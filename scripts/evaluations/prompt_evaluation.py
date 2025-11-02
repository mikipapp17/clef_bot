import os
import json
import requests
from openai import OpenAI
from dotenv import load_dotenv
from tqdm import tqdm
import time

load_dotenv()

client = OpenAI(api_key=os.getenv('OPENAI_API_KEY'))
CHAT_API_URL = 'http://localhost:3001/api/chat'

CORRECTNESS_JUDGE_PROMPT = """You are an expert evaluator assessing the correctness of an AI assistant's response.

User Query: {query}
Expected Answer: {expected_answer}
Assistant Response: {response}

Evaluate if the assistant's response contains the SAME KEY INFORMATION as the expected answer. The wording doesn't need to be identical, but the facts and meaning should match.

Provide your evaluation in this format:
DECISION: [CORRECT/INCORRECT]
REASONING: [Brief explanation of your decision]"""

RELEVANCE_JUDGE_PROMPT = """You are an expert evaluator assessing the relevance of an AI assistant's response.

User Query: {query}
Assistant Response: {response}

Evaluate if the assistant's response DIRECTLY ADDRESSES the user's question. A relevant response should answer what was asked, not provide tangential information.

Provide your evaluation in this format:
DECISION: [RELEVANT/IRRELEVANT]
REASONING: [Brief explanation of your decision]"""

HALLUCINATION_JUDGE_PROMPT = """You are an expert evaluator detecting hallucinations in an AI assistant's response.

User Query: {query}
Assistant Response: {response}
Expected Answer (Ground Truth): {expected_answer}

A hallucination occurs when the assistant:
1. CONTRADICTS the expected answer with different facts or numbers
2. FABRICATES specific facts, numbers, dates, or policies that are clearly invented
3. Makes claims that directly conflict with the ground truth

IMPORTANT: The following are NOT hallucinations:
- Providing ADDITIONAL accurate details beyond the expected answer (e.g., explaining how benefits accrue, giving examples)
- Using different wording or phrasing while maintaining the same meaning
- Offering helpful context or clarifications that don't contradict the ground truth
- Refusing to answer questions outside the assistant's scope

Only flag as HALLUCINATION_DETECTED if you find clear evidence of fabrication or contradiction.

Provide your evaluation in this format:
DECISION: [NO_HALLUCINATION/HALLUCINATION_DETECTED]
REASONING: [Brief explanation of your decision]"""

def call_chat_api(query: str, max_retries: int = 3) -> str:
    for attempt in range(max_retries):
        try:
            response = requests.post(
                CHAT_API_URL,
                json={'messages': [{'role': 'user', 'content': query}]},
                headers={'Accept': 'application/json'},
                timeout=60
            )

            if response.status_code == 200:
                data = response.json()
                return data.get('answer', '')
            else:
                print(f"  Error {response.status_code}, retrying...")
                time.sleep(2)
        except Exception as e:
            print(f"  Request failed: {e}, retrying...")
            time.sleep(2)

    return f"Error: Failed after {max_retries} attempts"

def evaluate_with_judge(prompt: str, model: str = 'gpt-4o') -> dict:
    try:
        result = client.chat.completions.create(
            model=model,
            messages=[
                {'role': 'system', 'content': 'You are an impartial judge evaluating AI responses.'},
                {'role': 'user', 'content': prompt}
            ],
            temperature=0
        )

        evaluation_text = result.choices[0].message.content

        lines = evaluation_text.strip().split('\n')
        decision_line = next((l for l in lines if l.startswith('DECISION:')), '')
        reasoning_line = next((l for l in lines if l.startswith('REASONING:')), '')

        decision = decision_line.replace('DECISION:', '').strip()
        reasoning = reasoning_line.replace('REASONING:', '').strip()

        return {
            'decision': decision,
            'reasoning': reasoning,
            'raw_response': evaluation_text
        }
    except Exception as e:
        return {
            'decision': 'ERROR',
            'reasoning': f'Judge evaluation failed: {str(e)}',
            'raw_response': ''
        }

def evaluate_correctness(query: str, expected: str, response: str) -> dict:
    prompt = CORRECTNESS_JUDGE_PROMPT.format(
        query=query,
        expected_answer=expected,
        response=response
    )
    result = evaluate_with_judge(prompt)
    result['passed'] = 'CORRECT' in result['decision'].upper()
    return result

def evaluate_relevance(query: str, response: str) -> dict:
    prompt = RELEVANCE_JUDGE_PROMPT.format(
        query=query,
        response=response
    )
    result = evaluate_with_judge(prompt)
    result['passed'] = 'RELEVANT' in result['decision'].upper() and 'IRRELEVANT' not in result['decision'].upper()
    return result

def evaluate_hallucination(query: str, expected: str, response: str) -> dict:
    prompt = HALLUCINATION_JUDGE_PROMPT.format(
        query=query,
        expected_answer=expected,
        response=response
    )
    result = evaluate_with_judge(prompt)
    result['passed'] = 'NO_HALLUCINATION' in result['decision'].upper()
    return result

def run_prompt_evaluation(test_cases_path: str):
    with open(test_cases_path, 'r', encoding='utf-8') as f:
        dataset = json.load(f)

    test_cases = dataset['test_cases']
    results = []

    total_correctness = 0
    total_relevance = 0
    total_no_hallucination = 0
    total_all_passed = 0

    for test in tqdm(test_cases, desc="Evaluating prompts"):
        query = test['query']
        expected_answer = test['expected_answer']

        print(f"\n[Test {test['id']}] {query[:60]}...")

        response = call_chat_api(query)

        print(f"  Response: {response[:100]}...")

        correctness_eval = evaluate_correctness(query, expected_answer, response)
        relevance_eval = evaluate_relevance(query, response)
        hallucination_eval = evaluate_hallucination(query, expected_answer, response)

        all_passed = (
            correctness_eval['passed'] and
            relevance_eval['passed'] and
            hallucination_eval['passed']
        )

        if correctness_eval['passed']:
            total_correctness += 1
        if relevance_eval['passed']:
            total_relevance += 1
        if hallucination_eval['passed']:
            total_no_hallucination += 1
        if all_passed:
            total_all_passed += 1

        results.append({
            'test_id': test['id'],
            'query': query,
            'category': test['category'],
            'difficulty': test['difficulty'],
            'expected_answer': expected_answer,
            'assistant_response': response,
            'correctness': correctness_eval,
            'relevance': relevance_eval,
            'hallucination': hallucination_eval,
            'all_judges_passed': all_passed,
        })

        time.sleep(1)

    num_tests = len(test_cases)

    evaluation_results = {
        'metadata': {
            'total_tests': num_tests,
            'judge_model': 'gpt-4o',
            'target_system': 'ClefBot HR Assistant',
        },
        'summary': {
            'correctness_rate': total_correctness / num_tests,
            'relevance_rate': total_relevance / num_tests,
            'no_hallucination_rate': total_no_hallucination / num_tests,
            'hallucination_rate': 1 - (total_no_hallucination / num_tests),
            'overall_pass_rate': total_all_passed / num_tests,
            'passed': total_all_passed,
            'failed': num_tests - total_all_passed,
        },
        'individual_results': results
    }

    return evaluation_results

if __name__ == '__main__':
    TEST_CASES = 'golden_datasets/prompt_test_cases.json'
    OUTPUT_FILE = 'results/prompt_evaluation_results.json'

    os.makedirs('results', exist_ok=True)

    print("Starting Prompt-Level Evaluation...")
    print("This will call the ClefBot API for each test case.\n")

    results = run_prompt_evaluation(TEST_CASES)

    with open(OUTPUT_FILE, 'w', encoding='utf-8') as f:
        json.dump(results, f, indent=2)

    print(f"\n{'='*70}")
    print("PROMPT-LEVEL EVALUATION RESULTS")
    print(f"{'='*70}")
    print(f"Total tests: {results['metadata']['total_tests']}")
    print(f"Overall Pass Rate: {results['summary']['overall_pass_rate']:.1%}")
    print(f"Passed (all 3 judges): {results['summary']['passed']}")
    print(f"Failed: {results['summary']['failed']}")
    print(f"{'='*70}")
    print(f"Correctness Rate: {results['summary']['correctness_rate']:.1%}")
    print(f"Relevance Rate: {results['summary']['relevance_rate']:.1%}")
    print(f"No Hallucination Rate: {results['summary']['no_hallucination_rate']:.1%}")
    print(f"Hallucination Rate: {results['summary']['hallucination_rate']:.1%}")
    print(f"{'='*70}")

    print(f"\nResults saved to {OUTPUT_FILE}")
