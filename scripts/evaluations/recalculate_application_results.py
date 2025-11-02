import json

RESULTS_FILE = 'results/application_evaluation_results.json'
TEST_CASES_FILE = 'golden_datasets/application_test_cases.json'

with open(RESULTS_FILE, 'r', encoding='utf-8') as f:
    results = json.load(f)

with open(TEST_CASES_FILE, 'r', encoding='utf-8') as f:
    test_cases = json.load(f)

criteria_map = {tc['id']: tc['success_criteria'] for tc in test_cases['test_cases']}

total_passed = 0

for result in results['individual_results']:
    test_id = result['test_id']
    criteria = criteria_map[test_id]

    quality = result['quality_scores']
    performance = result['performance']

    passed = (
        quality['completeness'] >= criteria.get('min_completeness', 3.5) and
        quality['accuracy'] >= criteria.get('min_accuracy', 3.5) and
        quality['helpfulness'] >= criteria.get('min_helpfulness', 3.5) and
        quality['coherence'] >= criteria.get('min_coherence', 3.5) and
        performance['avg_latency_ms'] <= criteria.get('max_avg_latency_ms', 8000)
    )

    result['passed'] = passed
    result['success_criteria'] = criteria

    if passed:
        total_passed += 1

    status = '[PASS]' if passed else '[FAIL]'
    print(f"Journey #{test_id}: {result['name']}")
    print(f"  Completeness: {quality['completeness']}/5.0 (min: {criteria['min_completeness']})")
    print(f"  Accuracy: {quality['accuracy']}/5.0 (min: {criteria['min_accuracy']})")
    print(f"  Helpfulness: {quality['helpfulness']}/5.0 (min: {criteria['min_helpfulness']})")
    print(f"  Coherence: {quality['coherence']}/5.0 (min: {criteria['min_coherence']})")
    print(f"  Latency: {performance['avg_latency_ms']}ms (max: {criteria['max_avg_latency_ms']}ms)")
    print(f"  Satisfaction: {result['user_satisfaction']}%")
    print(f"  Result: {status}\n")

num_tests = len(results['individual_results'])

results['summary']['passed'] = total_passed
results['summary']['failed'] = num_tests - total_passed
results['summary']['pass_rate'] = total_passed / num_tests

with open(RESULTS_FILE, 'w', encoding='utf-8') as f:
    json.dump(results, f, indent=2)

print("="*70)
print(f"UPDATED RESULTS (PROTOTYPE-LEVEL CRITERIA)")
print("="*70)
print(f"Total Journeys: {num_tests}")
print(f"Pass Rate: {results['summary']['pass_rate']:.1%}")
print(f"Passed: {total_passed}")
print(f"Failed: {num_tests - total_passed}")
print("="*70)
print(f"\nResults updated in {RESULTS_FILE}")
