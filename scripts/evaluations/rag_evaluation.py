import os
import json
import psycopg2
from openai import OpenAI
from dotenv import load_dotenv
from tqdm import tqdm
import numpy as np
from pathlib import Path

load_dotenv()

client = OpenAI(api_key=os.getenv('OPENAI_API_KEY'))
DB_URL = os.getenv('DATABASE_URL')

def get_embedding(text: str) -> list[float]:
    response = client.embeddings.create(
        input=text,
        model='text-embedding-3-small'
    )
    return response.data[0].embedding

def search_similar_chunks(query_embedding: list[float], top_k: int = 5, threshold: float = 0.2):
    conn = psycopg2.connect(DB_URL)
    cur = conn.cursor()

    cur.execute("""
        SELECT
            e.id,
            e.content,
            e.resource_id,
            1 - (e.embedding <=> %s::vector) as similarity
        FROM embeddings e
        WHERE 1 - (e.embedding <=> %s::vector) > %s
        ORDER BY e.embedding <=> %s::vector
        LIMIT %s
    """, (query_embedding, query_embedding, threshold, query_embedding, top_k))

    results = cur.fetchall()
    cur.close()
    conn.close()

    return [
        {
            'id': r[0],
            'content': r[1],
            'resource_id': r[2],
            'similarity': float(r[3])
        }
        for r in results
    ]

def check_document_in_results(expected_docs: list[str], retrieved_chunks: list[dict]) -> dict:
    found_docs = set()

    for chunk in retrieved_chunks:
        content = chunk['content'].lower()
        for expected_doc in expected_docs:
            doc_key = expected_doc.lower().replace('.md', '').replace(' ', '')
            if doc_key in content.lower().replace(' ', ''):
                found_docs.add(expected_doc)

    precision = len(found_docs) / len(retrieved_chunks) if retrieved_chunks else 0
    recall = len(found_docs) / len(expected_docs) if expected_docs else 0
    f1 = 2 * (precision * recall) / (precision + recall) if (precision + recall) > 0 else 0

    return {
        'found_count': len(found_docs),
        'expected_count': len(expected_docs),
        'retrieved_count': len(retrieved_chunks),
        'precision': precision,
        'recall': recall,
        'f1': f1,
        'found_docs': list(found_docs)
    }

def calculate_mrr(relevant_found: bool, rank: int) -> float:
    return 1.0 / rank if relevant_found else 0.0

def evaluate_rag_retrieval(test_cases_path: str, top_k: int = 5):
    with open(test_cases_path, 'r', encoding='utf-8') as f:
        dataset = json.load(f)

    test_cases = dataset['test_cases']
    results = []

    total_precision = 0
    total_recall = 0
    total_f1 = 0
    total_mrr = 0

    for test in tqdm(test_cases, desc="Evaluating RAG retrieval"):
        query = test['query']
        expected_docs = test['expected_documents']

        query_embedding = get_embedding(query)
        retrieved_chunks = search_similar_chunks(query_embedding, top_k=top_k)

        metrics = check_document_in_results(expected_docs, retrieved_chunks)

        mrr = 0.0
        for rank, chunk in enumerate(retrieved_chunks, 1):
            content_lower = chunk['content'].lower()
            for expected_doc in expected_docs:
                doc_key = expected_doc.lower().replace('.md', '').replace(' ', '')
                if doc_key in content_lower.replace(' ', ''):
                    mrr = calculate_mrr(True, rank)
                    break
            if mrr > 0:
                break

        total_precision += metrics['precision']
        total_recall += metrics['recall']
        total_f1 += metrics['f1']
        total_mrr += mrr

        results.append({
            'test_id': test['id'],
            'query': query,
            'category': test['category'],
            'expected_documents': expected_docs,
            'found_documents': metrics['found_docs'],
            'retrieved_count': metrics['retrieved_count'],
            'precision': metrics['precision'],
            'recall': metrics['recall'],
            'f1': metrics['f1'],
            'mrr': mrr,
            'top_similarity': retrieved_chunks[0]['similarity'] if retrieved_chunks else 0,
        })

    num_tests = len(test_cases)
    avg_precision = total_precision / num_tests
    avg_recall = total_recall / num_tests
    avg_f1 = total_f1 / num_tests
    avg_mrr = total_mrr / num_tests

    passed_tests = sum(1 for r in results if r['recall'] >= 0.5)
    failed_tests = num_tests - passed_tests

    evaluation_results = {
        'metadata': {
            'total_tests': num_tests,
            'top_k': top_k,
            'threshold': 0.2,
        },
        'summary': {
            'avg_precision': float(avg_precision),
            'avg_recall': float(avg_recall),
            'avg_f1': float(avg_f1),
            'avg_mrr': float(avg_mrr),
            'passed': passed_tests,
            'failed': failed_tests,
            'pass_rate': passed_tests / num_tests,
        },
        'individual_results': results
    }

    return evaluation_results

def save_results_to_db(results: dict):
    from datetime import datetime
    import sys
    sys.path.append(str(Path(__file__).parent.parent.parent))

    from lib.db import db
    from lib.db.schema.monitoring import evaluations
    from nanoid import generate as nanoid

    db.insert(evaluations).values({
        'id': nanoid(),
        'type': 'rag',
        'timestamp': datetime.now(),
        'total_tests': results['metadata']['total_tests'],
        'passed': results['summary']['passed'],
        'failed': results['summary']['failed'],
        'precision': str(results['summary']['avg_precision']),
        'recall': str(results['summary']['avg_recall']),
        'f1_score': str(results['summary']['avg_f1']),
        'results_json': json.dumps(results),
    }).execute()

if __name__ == '__main__':
    TEST_CASES = 'golden_datasets/rag_test_cases.json'
    OUTPUT_FILE = 'results/rag_evaluation_results.json'

    os.makedirs('results', exist_ok=True)

    print("Starting RAG evaluation...")
    results = evaluate_rag_retrieval(TEST_CASES, top_k=5)

    with open(OUTPUT_FILE, 'w', encoding='utf-8') as f:
        json.dump(results, f, indent=2)

    print(f"\n{'='*60}")
    print("RAG EVALUATION RESULTS")
    print(f"{'='*60}")
    print(f"Total tests: {results['metadata']['total_tests']}")
    print(f"Passed: {results['summary']['passed']}")
    print(f"Failed: {results['summary']['failed']}")
    print(f"Pass rate: {results['summary']['pass_rate']:.1%}")
    print(f"{'='*60}")
    print(f"Average Precision: {results['summary']['avg_precision']:.2%}")
    print(f"Average Recall: {results['summary']['avg_recall']:.2%}")
    print(f"Average F1 Score: {results['summary']['avg_f1']:.2%}")
    print(f"Average MRR: {results['summary']['avg_mrr']:.3f}")
    print(f"{'='*60}")

    print(f"\nResults saved to {OUTPUT_FILE}")
