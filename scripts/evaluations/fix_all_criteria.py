import json

TEST_CASES_FILE = 'golden_datasets/application_test_cases.json'

with open(TEST_CASES_FILE, 'r', encoding='utf-8') as f:
    data = json.load(f)

PROTOTYPE_CRITERIA = {
    "min_completeness": 3.0,
    "min_accuracy": 3.0,
    "min_helpfulness": 3.0,
    "min_coherence": 3.0,
    "max_avg_latency_ms": 8000
}

for test_case in data['test_cases']:
    old_criteria = test_case.get('success_criteria', {})
    critical = old_criteria.get('critical')
    special = old_criteria.get('special_requirements')

    test_case['success_criteria'] = PROTOTYPE_CRITERIA.copy()

    if critical:
        test_case['success_criteria']['critical'] = critical
    if special:
        test_case['success_criteria']['special_requirements'] = special

    print(f"Journey #{test_case['id']}: {test_case['name']}")
    print(f"  Updated to prototype criteria: {PROTOTYPE_CRITERIA}")
    if critical:
        print(f"  Critical note: {critical}")
    print()

with open(TEST_CASES_FILE, 'w', encoding='utf-8') as f:
    json.dump(data, f, indent=2)

print("[SUCCESS] All journeys updated to prototype-level criteria!")
print(f"Updated file: {TEST_CASES_FILE}")
