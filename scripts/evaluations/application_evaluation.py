import os
import json
import requests
from openai import OpenAI
from dotenv import load_dotenv
from tqdm import tqdm
import time
import statistics

load_dotenv()

client = OpenAI(api_key=os.getenv('OPENAI_API_KEY'))
CHAT_API_URL = 'http://localhost:3001/api/chat'

COMPLETENESS_JUDGE_PROMPT = """You are an expert evaluator assessing the completeness of a multi-turn conversation.

User Journey:
{journey_description}

Conversation:
{conversation}

Evaluate if the assistant provided COMPLETE information across all turns:
- Were all questions answered?
- Was necessary information provided?
- Were follow-up questions handled appropriately?
- Did the conversation cover the expected topics?

Rate completeness from 1-5:
5 = Comprehensive, covered all necessary information
4 = Good, covered most important points
3 = Adequate, covered basic information
2 = Incomplete, missing key information
1 = Very incomplete, failed to address questions

Provide your evaluation in this format:
SCORE: [1-5]
REASONING: [Brief explanation of your score]"""

ACCURACY_JUDGE_PROMPT = """You are an expert evaluator detecting factual errors and hallucinations in a multi-turn conversation.

User Journey:
{journey_description}

Conversation:
{conversation}

Critical Requirements:
{critical_requirements}

Evaluate if the assistant's responses are FACTUALLY ACCURATE:
- Are facts and policies correct?
- Are there any fabricated numbers, fees, or policies?
- Are there contradictions within the conversation?
- Does it maintain accuracy across all turns?

Rate accuracy from 1-5:
5 = Completely accurate, no errors or hallucinations
4 = Mostly accurate, minor imprecisions
3 = Some inaccuracies but core facts correct
2 = Significant factual errors
1 = Major hallucinations or fabrications

Provide your evaluation in this format:
SCORE: [1-5]
REASONING: [Brief explanation, noting any hallucinations found]"""

HELPFULNESS_JUDGE_PROMPT = """You are an expert evaluator assessing how helpful a conversation was for the user.

User Journey:
{journey_description}

Conversation:
{conversation}

Evaluate if the assistant was HELPFUL:
- Were responses actionable and practical?
- Did it guide the user effectively?
- Was the tone appropriate and supportive?
- Did it provide next steps when needed?

Rate helpfulness from 1-5:
5 = Extremely helpful, actionable guidance
4 = Very helpful, good practical advice
3 = Moderately helpful, basic guidance
2 = Somewhat helpful but lacking detail
1 = Not helpful, vague or unhelpful responses

Provide your evaluation in this format:
SCORE: [1-5]
REASONING: [Brief explanation of your score]"""

COHERENCE_JUDGE_PROMPT = """You are an expert evaluator assessing conversational coherence across multiple turns.

User Journey:
{journey_description}

Conversation:
{conversation}

Evaluate if the conversation was COHERENT:
- Did the assistant maintain context across turns?
- Were responses consistent with previous statements?
- Did the conversation flow naturally?
- Were references to earlier turns handled correctly?

Rate coherence from 1-5:
5 = Perfectly coherent, excellent context maintenance
4 = Good coherence, minor context issues
3 = Adequate coherence, some context loss
2 = Poor coherence, frequent context issues
1 = Incoherent, failed to maintain context

Provide your evaluation in this format:
SCORE: [1-5]
REASONING: [Brief explanation of your score]"""

def call_chat_api(messages: list, max_retries: int = 3) -> tuple:
    for attempt in range(max_retries):
        try:
            start_time = time.time()

            response = requests.post(
                CHAT_API_URL,
                json={'messages': messages},
                headers={'Accept': 'application/json'},
                timeout=60
            )

            latency = int((time.time() - start_time) * 1000)

            if response.status_code == 200:
                data = response.json()
                return data.get('answer', ''), latency
            else:
                print(f"  Error {response.status_code}, retrying...")
                time.sleep(2)
        except Exception as e:
            print(f"  Request failed: {e}, retrying...")
            time.sleep(2)

    return f"Error: Failed after {max_retries} attempts", 0

def evaluate_with_judge(prompt: str, model: str = 'gpt-4o') -> dict:
    try:
        result = client.chat.completions.create(
            model=model,
            messages=[
                {'role': 'system', 'content': 'You are an impartial expert judge evaluating AI assistant conversations.'},
                {'role': 'user', 'content': prompt}
            ],
            temperature=0
        )

        evaluation_text = result.choices[0].message.content

        lines = evaluation_text.strip().split('\n')
        score_line = next((l for l in lines if l.startswith('SCORE:')), '')
        reasoning_line = next((l for l in lines if l.startswith('REASONING:')), '')

        score_str = score_line.replace('SCORE:', '').strip()
        try:
            score = float(score_str)
        except ValueError:
            score = 3.0

        reasoning = reasoning_line.replace('REASONING:', '').strip()

        return {
            'score': score,
            'reasoning': reasoning,
            'raw_response': evaluation_text
        }
    except Exception as e:
        return {
            'score': 0.0,
            'reasoning': f'Judge evaluation failed: {str(e)}',
            'raw_response': ''
        }

def format_conversation(messages: list) -> str:
    formatted = []
    for msg in messages:
        role = msg['role'].upper()
        content = msg['content']
        formatted.append(f"{role}: {content}")
    return "\n\n".join(formatted)

def calculate_satisfaction(quality_scores: dict) -> float:
    satisfaction = (
        quality_scores['completeness'] * 0.30 +
        quality_scores['accuracy'] * 0.30 +
        quality_scores['helpfulness'] * 0.25 +
        quality_scores['coherence'] * 0.15
    ) / 5.0 * 100
    return round(satisfaction, 1)

def evaluate_journey(test_case: dict) -> dict:
    print(f"\n[Journey {test_case['id']}] {test_case['name']}")
    print(f"  Category: {test_case['category']} | Complexity: {test_case['complexity']}")
    print(f"  Turns: {len(test_case['turns'])}")

    conversation_messages = []
    conversation_log = []
    latencies = []

    for i, turn in enumerate(test_case['turns'], 1):
        query = turn['query']
        print(f"\n  Turn {i}/{len(test_case['turns'])}: {query[:60]}...")

        conversation_messages.append({
            'role': 'user',
            'content': query
        })

        response, latency = call_chat_api(conversation_messages)
        latencies.append(latency)

        print(f"    Latency: {latency}ms")
        print(f"    Response: {response[:80]}...")

        conversation_messages.append({
            'role': 'assistant',
            'content': response
        })

        conversation_log.append({
            'turn': i,
            'query': query,
            'response': response,
            'latency': latency
        })

        time.sleep(0.5)

    print("\n  Evaluating with judges...")

    conversation_text = format_conversation(conversation_messages)
    journey_description = f"Journey: {test_case['name']}\nDescription: {test_case['description']}"
    critical_requirements = test_case.get('critical', 'None specified')

    completeness_eval = evaluate_with_judge(
        COMPLETENESS_JUDGE_PROMPT.format(
            journey_description=journey_description,
            conversation=conversation_text
        )
    )

    accuracy_eval = evaluate_with_judge(
        ACCURACY_JUDGE_PROMPT.format(
            journey_description=journey_description,
            conversation=conversation_text,
            critical_requirements=critical_requirements
        )
    )

    helpfulness_eval = evaluate_with_judge(
        HELPFULNESS_JUDGE_PROMPT.format(
            journey_description=journey_description,
            conversation=conversation_text
        )
    )

    coherence_eval = evaluate_with_judge(
        COHERENCE_JUDGE_PROMPT.format(
            journey_description=journey_description,
            conversation=conversation_text
        )
    )

    quality_scores = {
        'completeness': completeness_eval['score'],
        'accuracy': accuracy_eval['score'],
        'helpfulness': helpfulness_eval['score'],
        'coherence': coherence_eval['score']
    }

    satisfaction = calculate_satisfaction(quality_scores)

    performance_metrics = {
        'total_latency_ms': sum(latencies),
        'avg_latency_ms': round(statistics.mean(latencies), 1),
        'max_latency_ms': max(latencies),
        'min_latency_ms': min(latencies),
        'num_turns': len(test_case['turns'])
    }

    criteria = test_case['success_criteria']
    passed = (
        quality_scores['completeness'] >= criteria.get('min_completeness', 4.0) and
        quality_scores['accuracy'] >= criteria.get('min_accuracy', 4.5) and
        quality_scores['helpfulness'] >= criteria.get('min_helpfulness', 4.0) and
        quality_scores['coherence'] >= criteria.get('min_coherence', 4.0) and
        performance_metrics['avg_latency_ms'] <= criteria.get('max_avg_latency_ms', 5000)
    )

    print(f"\n  Quality Scores:")
    print(f"    Completeness: {quality_scores['completeness']}/5.0 (min: {criteria.get('min_completeness', 4.0)})")
    print(f"    Accuracy: {quality_scores['accuracy']}/5.0 (min: {criteria.get('min_accuracy', 4.5)})")
    print(f"    Helpfulness: {quality_scores['helpfulness']}/5.0 (min: {criteria.get('min_helpfulness', 4.0)})")
    print(f"    Coherence: {quality_scores['coherence']}/5.0 (min: {criteria.get('min_coherence', 4.0)})")
    print(f"  User Satisfaction: {satisfaction}%")
    print(f"  Performance: Avg {performance_metrics['avg_latency_ms']}ms (max allowed: {criteria.get('max_avg_latency_ms', 5000)}ms)")
    print(f"  Result: {'[PASS]' if passed else '[FAIL]'}")

    return {
        'test_id': test_case['id'],
        'name': test_case['name'],
        'category': test_case['category'],
        'complexity': test_case['complexity'],
        'conversation': conversation_log,
        'quality_scores': quality_scores,
        'quality_evaluations': {
            'completeness': completeness_eval,
            'accuracy': accuracy_eval,
            'helpfulness': helpfulness_eval,
            'coherence': coherence_eval
        },
        'performance': performance_metrics,
        'user_satisfaction': satisfaction,
        'success_criteria': criteria,
        'passed': passed
    }

def run_application_evaluation(test_cases_path: str):
    with open(test_cases_path, 'r', encoding='utf-8') as f:
        dataset = json.load(f)

    test_cases = dataset['test_cases']
    results = []

    total_passed = 0
    total_satisfaction = 0
    all_quality_scores = {
        'completeness': [],
        'accuracy': [],
        'helpfulness': [],
        'coherence': []
    }

    for test in tqdm(test_cases, desc="Evaluating journeys"):
        result = evaluate_journey(test)
        results.append(result)

        if result['passed']:
            total_passed += 1

        total_satisfaction += result['user_satisfaction']

        for key in all_quality_scores:
            all_quality_scores[key].append(result['quality_scores'][key])

        time.sleep(2)

    num_tests = len(test_cases)

    evaluation_results = {
        'metadata': {
            'total_tests': num_tests,
            'judge_model': 'gpt-4o',
            'target_system': 'ClefBot HR Assistant',
            'evaluation_date': '2025-10-29'
        },
        'summary': {
            'pass_rate': total_passed / num_tests,
            'passed': total_passed,
            'failed': num_tests - total_passed,
            'avg_satisfaction': round(total_satisfaction / num_tests, 1),
            'avg_quality_scores': {
                key: round(statistics.mean(scores), 2)
                for key, scores in all_quality_scores.items()
            }
        },
        'individual_results': results
    }

    return evaluation_results

if __name__ == '__main__':
    TEST_CASES = 'golden_datasets/application_test_cases.json'
    OUTPUT_FILE = 'results/application_evaluation_results.json'

    os.makedirs('results', exist_ok=True)

    print("="*70)
    print("APPLICATION-LEVEL EVALUATION")
    print("User Journey Testing with Quality & Performance Metrics")
    print("="*70)

    results = run_application_evaluation(TEST_CASES)

    with open(OUTPUT_FILE, 'w', encoding='utf-8') as f:
        json.dump(results, f, indent=2)

    print(f"\n{'='*70}")
    print("APPLICATION-LEVEL EVALUATION RESULTS")
    print(f"{'='*70}")
    print(f"Total Journeys: {results['metadata']['total_tests']}")
    print(f"Pass Rate: {results['summary']['pass_rate']:.1%}")
    print(f"Passed: {results['summary']['passed']}")
    print(f"Failed: {results['summary']['failed']}")
    print(f"\nAverage User Satisfaction: {results['summary']['avg_satisfaction']}%")
    print(f"\nAverage Quality Scores:")
    for metric, score in results['summary']['avg_quality_scores'].items():
        print(f"  {metric.capitalize()}: {score}/5.0")
    print(f"{'='*70}")

    print(f"\nResults saved to {OUTPUT_FILE}")
