import os
import json
from typing import Dict, Any, List
from openai import OpenAI
from dotenv import load_dotenv
from datetime import datetime
from pathlib import Path

load_dotenv()

SCRIPT_DIR = Path(__file__).parent
PROJECT_ROOT = SCRIPT_DIR.parent

DOMAIN_ACCURACY_JUDGE_PROMPT = """You are an expert evaluator assessing a recipe assistant's domain accuracy.

Evaluate the assistant's response on a 0-3 scale for DOMAIN ACCURACY:

**Scoring Criteria:**

0 - No answer or completely incorrect
   - Assistant says it doesn't have the information when it should
   - Provides completely wrong recipe or information
   - No useful recipe information provided

1 - Partially correct but missing key information
   - Found a recipe but missing either ingredients OR steps
   - Correct category but wrong specific recipe
   - Information is too vague to be useful

2 - Correct but incomplete recipe
   - Has both ingredients and steps but missing some details
   - Most information is accurate but lacks completeness
   - Minor details missing (measurements, timing, etc.)

3 - Complete and accurate recipe
   - Provides full recipe with ingredients AND steps
   - Information appears to come from knowledge base (not hallucinated)
   - Answers the user's question completely
   - Appropriate level of detail

**User Query:** {user_query}

**Assistant Response:** {assistant_response}

**Conversation Context:**
{conversation_context}

Provide your evaluation in the following format:
SCORE: [0, 1, 2, or 3]
REASONING: [Detailed explanation of your decision. Explain what information was present, what was missing, and why you gave this score. Be specific about whether the recipe seems complete, accurate, and relevant to the query.]
"""

CONVERSATION_SUCCESS_JUDGE_PROMPT = """You are evaluating whether a conversation between a user and a recipe assistant was successful.

**User's Goal:** {user_goal}

**Full Conversation:**
{full_conversation}

Evaluate if the user's goal was achieved by the end of the conversation.

Consider:
- Did the user get the recipe or information they were looking for?
- Was the conversation helpful and productive?
- Did the assistant address the user's needs?

Provide your evaluation:
SUCCESS: [YES or NO]
REASONING: [Explain whether the goal was achieved and why]
"""

class DomainAccuracyJudge:
    def __init__(self, openai_api_key: str = None):
        api_key = openai_api_key or os.getenv("OPENAI_API_KEY")
        if not api_key:
            raise ValueError("OpenAI API key must be provided")

        self.openai_client = OpenAI(api_key=api_key)

    def format_conversation_context(self, messages: List[Dict[str, str]], current_turn: int) -> str:
        if current_turn == 0:
            return "(First turn - no previous context)"

        context_messages = messages[:current_turn * 2]
        formatted = []
        for msg in context_messages:
            role = msg.get("role", "unknown").upper()
            content = msg.get("content", "")
            formatted.append(f"{role}: {content}")

        return "\n".join(formatted)

    def evaluate_turn(self, user_query: str, assistant_response: str, conversation_context: str) -> Dict[str, Any]:
        prompt = DOMAIN_ACCURACY_JUDGE_PROMPT.format(
            user_query=user_query,
            assistant_response=assistant_response,
            conversation_context=conversation_context
        )

        try:
            response = self.openai_client.chat.completions.create(
                model="gpt-4o",
                messages=[{"role": "user", "content": prompt}],
                temperature=0.3
            )

            result = response.choices[0].message.content.strip()

            score = None
            reasoning = None

            lines = result.split('\n')
            for line in lines:
                if line.startswith("SCORE:"):
                    score_text = line.replace("SCORE:", "").strip()
                    try:
                        score = int(score_text)
                    except ValueError:
                        score = 0
                elif line.startswith("REASONING:"):
                    reasoning = line.replace("REASONING:", "").strip()

            if reasoning is None:
                for i, line in enumerate(lines):
                    if line.startswith("REASONING:"):
                        reasoning = "\n".join(lines[i:]).replace("REASONING:", "").strip()
                        break

            if score is None or reasoning is None:
                score = 0
                reasoning = result

            return {
                "score": score,
                "reasoning": reasoning,
                "raw_response": result
            }

        except Exception as e:
            return {
                "score": 0,
                "reasoning": f"Error in evaluation: {str(e)}",
                "raw_response": None
            }

    def evaluate_conversation_success(self, conversation: Dict[str, Any]) -> Dict[str, Any]:
        full_conversation = []
        for msg in conversation["messages"]:
            role = msg["role"].upper()
            content = msg["content"]
            full_conversation.append(f"{role}: {content}")

        conversation_text = "\n\n".join(full_conversation)

        prompt = CONVERSATION_SUCCESS_JUDGE_PROMPT.format(
            user_goal=conversation["goal"],
            full_conversation=conversation_text
        )

        try:
            response = self.openai_client.chat.completions.create(
                model="gpt-4o",
                messages=[{"role": "user", "content": prompt}],
                temperature=0.3
            )

            result = response.choices[0].message.content.strip()

            success = None
            reasoning = None

            lines = result.split('\n')
            for line in lines:
                if line.startswith("SUCCESS:"):
                    success_text = line.replace("SUCCESS:", "").strip().upper()
                    success = success_text == "YES"
                elif line.startswith("REASONING:"):
                    reasoning = line.replace("REASONING:", "").strip()

            if reasoning is None:
                for i, line in enumerate(lines):
                    if line.startswith("REASONING:"):
                        reasoning = "\n".join(lines[i:]).replace("REASONING:", "").strip()
                        break

            if success is None or reasoning is None:
                success = False
                reasoning = result

            return {
                "success": success,
                "reasoning": reasoning,
                "raw_response": result
            }

        except Exception as e:
            return {
                "success": False,
                "reasoning": f"Error in evaluation: {str(e)}",
                "raw_response": None
            }

    def evaluate_conversations(self, conversations_file: str, output_file: str = None) -> Dict[str, Any]:
        with open(conversations_file, 'r', encoding='utf-8') as f:
            data = json.load(f)

        conversations = data["conversations"]

        print(f"\n{'='*60}")
        print(f"Evaluating {len(conversations)} conversations")
        print(f"{'='*60}\n")

        evaluated_conversations = []
        total_score = 0
        total_turns = 0
        successful_conversations = 0

        for i, conversation in enumerate(conversations):
            print(f"Evaluating conversation {i + 1}/{len(conversations)}: {conversation['persona_name']}")

            evaluated_turns = []

            for turn_idx, turn in enumerate(conversation["turns"]):
                context = self.format_conversation_context(conversation["messages"], turn_idx)

                turn_evaluation = self.evaluate_turn(
                    user_query=turn["user_message"],
                    assistant_response=turn["assistant_response"],
                    conversation_context=context
                )

                evaluated_turns.append({
                    "turn_number": turn["turn_number"],
                    "user_message": turn["user_message"],
                    "assistant_response": turn["assistant_response"],
                    "evaluation": turn_evaluation
                })

                total_score += turn_evaluation["score"]
                total_turns += 1

                print(f"  Turn {turn['turn_number']}: Score {turn_evaluation['score']}/3")

            conversation_success = self.evaluate_conversation_success(conversation)

            if conversation_success["success"]:
                successful_conversations += 1

            evaluated_conversation = {
                "persona": conversation["persona"],
                "persona_name": conversation["persona_name"],
                "goal": conversation["goal"],
                "timestamp": conversation["timestamp"],
                "turns": evaluated_turns,
                "conversation_success": conversation_success,
                "average_turn_score": sum(t["evaluation"]["score"] for t in evaluated_turns) / len(evaluated_turns) if evaluated_turns else 0
            }

            evaluated_conversations.append(evaluated_conversation)
            print(f"  Conversation success: {conversation_success['success']}")
            print(f"  Average turn score: {evaluated_conversation['average_turn_score']:.2f}/3\n")

        avg_score = total_score / total_turns if total_turns > 0 else 0
        success_rate = successful_conversations / len(conversations) if conversations else 0

        results = {
            "metadata": {
                "evaluation_timestamp": datetime.now().isoformat(),
                "source_file": conversations_file,
                "total_conversations": len(conversations),
                "total_turns": total_turns
            },
            "summary": {
                "average_domain_accuracy_score": avg_score,
                "successful_conversations": successful_conversations,
                "success_rate": success_rate,
                "score_distribution": self.calculate_score_distribution(evaluated_conversations)
            },
            "evaluated_conversations": evaluated_conversations
        }

        if output_file:
            with open(output_file, 'w', encoding='utf-8') as f:
                json.dump(results, f, indent=2, ensure_ascii=False)

            print(f"\n{'='*60}")
            print(f"Evaluation complete!")
            print(f"Average domain accuracy score: {avg_score:.2f}/3")
            print(f"Successful conversations: {successful_conversations}/{len(conversations)} ({success_rate:.1%})")
            print(f"Results saved to: {output_file}")
            print(f"{'='*60}\n")

        return results

    def calculate_score_distribution(self, evaluated_conversations: List[Dict[str, Any]]) -> Dict[str, int]:
        distribution = {0: 0, 1: 0, 2: 0, 3: 0}

        for conv in evaluated_conversations:
            for turn in conv["turns"]:
                score = turn["evaluation"]["score"]
                if score in distribution:
                    distribution[score] += 1

        return distribution

if __name__ == "__main__":
    import argparse

    try:
        parser = argparse.ArgumentParser(description="Evaluate recipe assistant conversations for domain accuracy")
        parser.add_argument("--input", type=str, default="baseline_conversations.json", help="Input conversations file name (in results/ folder)")
        parser.add_argument("--output", type=str, default="baseline_evaluation.json", help="Output evaluation file name (in results/ folder)")

        args = parser.parse_args()

        judge = DomainAccuracyJudge()

        conversations_file = PROJECT_ROOT / "results" / args.input
        output_file = PROJECT_ROOT / "results" / args.output

        if not conversations_file.exists():
            print(f"Error: {conversations_file} not found")
            print("Please run multi_turn_eval.py first to generate conversations")
            exit(1)

        results = judge.evaluate_conversations(str(conversations_file), str(output_file))

        print("\nScore Distribution:")
        for score, count in results["summary"]["score_distribution"].items():
            print(f"  Score {score}: {count} turns")

    except Exception as e:
        print(f"Error during evaluation: {e}")
        import traceback
        traceback.print_exc()
