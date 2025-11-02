import os
import json
import requests
from typing import List, Dict, Any
from openai import OpenAI
from dotenv import load_dotenv
from datetime import datetime
from pathlib import Path

load_dotenv()

SCRIPT_DIR = Path(__file__).parent
PROJECT_ROOT = SCRIPT_DIR.parent

NEXT_JS_CHAT_URL = "http://localhost:3000/api/chat"

CONVERSATION_GENERATOR_PROMPT = """You are simulating a user with the following persona:

Name: {persona_name}
Description: {persona_description}
Goal: {persona_goal}
Behavior: {persona_behavior}

Current conversation history:
{conversation_history}

Generate the NEXT user message in this conversation. The message should:
1. Be natural and consistent with the persona
2. Either be an initial query (if conversation is empty) or a follow-up based on the assistant's last response
3. Be 1-2 sentences maximum
4. Be in English
5. Stay focused on the persona's goal

If the goal has been achieved or the conversation has reached a natural conclusion after 2-3 exchanges, respond with exactly: "CONVERSATION_END"

Generate only the user's next message, nothing else:"""

class MultiTurnEvaluator:
    def __init__(self, personas_file: str = None, queries_file: str = None, openai_api_key: str = None):
        api_key = openai_api_key or os.getenv("OPENAI_API_KEY")
        if not api_key:
            raise ValueError("OpenAI API key must be provided")

        self.openai_client = OpenAI(api_key=api_key)

        if personas_file is None:
            personas_file = SCRIPT_DIR / "personas.json"

        with open(personas_file, 'r', encoding='utf-8') as f:
            self.personas = json.load(f)

        if queries_file is None:
            queries_file = SCRIPT_DIR / "generated_queries.json"

        with open(queries_file, 'r', encoding='utf-8') as f:
            self.generated_queries = json.load(f)

        self.query_indices = {
            "experienced_cook": 0,
            "beginner_cook": 0,
            "quick_meal_seeker": 0
        }

    def format_conversation_history(self, messages: List[Dict[str, str]]) -> str:
        if not messages:
            return "(Empty conversation - this will be the first message)"

        formatted = []
        for msg in messages:
            role = msg.get("role", "unknown")
            content = msg.get("content", "")
            formatted.append(f"{role.upper()}: {content}")

        return "\n".join(formatted)

    def generate_user_message(self, persona: Dict[str, Any], conversation_history: List[Dict[str, str]]) -> str:
        conversation_text = self.format_conversation_history(conversation_history)

        prompt = CONVERSATION_GENERATOR_PROMPT.format(
            persona_name=persona["name"],
            persona_description=persona["description"],
            persona_goal=persona["goal"],
            persona_behavior=persona["behavior"],
            conversation_history=conversation_text
        )

        response = self.openai_client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{"role": "user", "content": prompt}],
            temperature=0.7
        )

        return response.choices[0].message.content.strip()

    def call_assistant(self, messages: List[Dict[str, str]]) -> str:
        try:
            response = requests.post(
                NEXT_JS_CHAT_URL,
                json={"messages": messages},
                headers={"Content-Type": "application/json"},
                timeout=60
            )

            if response.status_code != 200:
                error_msg = f"Error: Assistant returned status {response.status_code}"
                try:
                    error_detail = response.text[:500]
                    print(f"Error response: {error_detail}")
                except:
                    pass
                return error_msg

            response_text = ""
            lines = response.text.strip().split('\n')
            text_delta_count = 0

            for line in lines:
                if not line.strip():
                    continue

                if line.startswith('data:'):
                    try:
                        json_str = line[5:].strip()
                        data = json.loads(json_str)

                        if isinstance(data, dict):
                            msg_type = data.get('type', '')

                            if msg_type == 'text-delta':
                                delta_text = data.get('textDelta', '') or data.get('delta', '')
                                response_text += delta_text
                                text_delta_count += 1
                            elif msg_type == 'text':
                                response_text += data.get('text', '')

                    except json.JSONDecodeError:
                        continue

                elif line.startswith('0:'):
                    try:
                        json_str = line[2:].strip()
                        if json_str.startswith('"') and json_str.endswith('"'):
                            text_content = json.loads(json_str)
                            response_text += text_content
                        else:
                            data = json.loads(json_str)
                            if isinstance(data, str):
                                response_text += data
                    except json.JSONDecodeError:
                        continue

            if not response_text:
                print(f"WARNING: No text response extracted")
                print(f"DEBUG: Found {text_delta_count} text-delta messages")
                print(f"DEBUG: Total lines in response: {len(lines)}")
                response_text = "[Assistant called tools but provided no text response]"

            return response_text.strip()

        except requests.exceptions.RequestException as e:
            return f"Error calling assistant: {str(e)}"

    def get_next_query_for_persona(self, persona_key: str) -> str:
        persona_queries = self.generated_queries["personas"].get(persona_key, {}).get("queries", [])

        if not persona_queries:
            return None

        current_index = self.query_indices[persona_key]

        if current_index >= len(persona_queries):
            self.query_indices[persona_key] = 0
            current_index = 0

        query = persona_queries[current_index]["query"]
        self.query_indices[persona_key] += 1

        return query

    def simulate_conversation(self, persona_key: str, max_turns: int = 3) -> Dict[str, Any]:
        persona = self.personas[persona_key]
        conversation = {
            "persona": persona_key,
            "persona_name": persona["name"],
            "goal": persona["goal"],
            "timestamp": datetime.now().isoformat(),
            "turns": [],
            "messages": []
        }

        print(f"\n{'='*60}")
        print(f"Starting conversation with {persona['name']}")
        print(f"Goal: {persona['goal']}")
        print(f"{'='*60}\n")

        for turn in range(max_turns):
            if turn == 0:
                user_message = self.get_next_query_for_persona(persona_key)
                if not user_message:
                    print(f"No queries available for {persona_key}")
                    break
            else:
                user_message = self.generate_user_message(persona, conversation["messages"])

                if user_message == "CONVERSATION_END":
                    print("Conversation reached natural conclusion")
                    break

            print(f"USER (Turn {turn + 1}): {user_message}")

            conversation["messages"].append({
                "role": "user",
                "content": user_message
            })

            assistant_response = self.call_assistant(conversation["messages"])

            print(f"ASSISTANT: {assistant_response[:200]}{'...' if len(assistant_response) > 200 else ''}\n")

            conversation["messages"].append({
                "role": "assistant",
                "content": assistant_response
            })

            conversation["turns"].append({
                "turn_number": turn + 1,
                "user_message": user_message,
                "assistant_response": assistant_response
            })

        return conversation

    def run_evaluation(self, num_conversations: int = 5, output_file: str = None) -> List[Dict[str, Any]]:
        persona_keys = list(self.personas.keys())
        conversations = []

        persona_distribution = {
            "experienced_cook": 2,
            "beginner_cook": 2,
            "quick_meal_seeker": 1
        }

        conversation_plan = []
        for persona_key, count in persona_distribution.items():
            conversation_plan.extend([persona_key] * count)

        print(f"\n{'#'*60}")
        print(f"Starting Multi-Turn Evaluation")
        print(f"Total conversations: {len(conversation_plan)}")
        print(f"Distribution: {persona_distribution}")
        print(f"{'#'*60}")

        for i, persona_key in enumerate(conversation_plan):
            print(f"\nConversation {i + 1}/{len(conversation_plan)}")
            conversation = self.simulate_conversation(persona_key)
            conversations.append(conversation)

        results = {
            "metadata": {
                "timestamp": datetime.now().isoformat(),
                "total_conversations": len(conversations),
                "persona_distribution": persona_distribution,
                "next_js_url": NEXT_JS_CHAT_URL
            },
            "conversations": conversations
        }

        if output_file:
            with open(output_file, 'w', encoding='utf-8') as f:
                json.dump(results, f, indent=2, ensure_ascii=False)
            print(f"\n{'='*60}")
            print(f"Evaluation results saved to: {output_file}")
            print(f"{'='*60}\n")

        return results

if __name__ == "__main__":
    import sys

    try:
        evaluator = MultiTurnEvaluator()

        iteration = sys.argv[1] if len(sys.argv) > 1 else "baseline"
        output_file = PROJECT_ROOT / "results" / f"{iteration}_conversations.json"

        print(f"Running {iteration} evaluation")
        print("IMPORTANT: Make sure your Next.js app is running on http://localhost:3000")
        print("Run: pnpm dev")
        input("Press Enter when ready to start evaluation...")

        results = evaluator.run_evaluation(output_file=str(output_file))

        print(f"\nCompleted {len(results['conversations'])} conversations")
        print(f"Results saved to {output_file}")
        print(f"\nNext step: Run domain_judge.py --input {iteration}_conversations.json --output {iteration}_evaluation.json")

    except Exception as e:
        print(f"Error during evaluation: {e}")
        import traceback
        traceback.print_exc()
