import os
import requests
from pathlib import Path

API_URL = os.getenv('API_URL', 'http://localhost:3000')
RECIPES_DIR = Path(__file__).parent.parent / 'docs' / 'recipes'

test_files = ['hummus.md', 'pad-thai.md', 'lemon-tahini-dressing.md']

for filename in test_files:
    recipe_file = RECIPES_DIR / filename
    if not recipe_file.exists():
        print(f'File not found: {filename}')
        continue

    content = recipe_file.read_text(encoding='utf-8')
    print(f'\nUploading {filename} ({len(content)} chars)...')

    try:
        response = requests.post(
            f'{API_URL}/api/documents/upload',
            json={'content': content, 'filename': filename},
            timeout=120
        )

        if response.status_code == 200:
            data = response.json()
            print(f'✓ Success: {data.get("message")}')
        else:
            print(f'✗ Error: {response.status_code} - {response.text}')
    except Exception as e:
        print(f'✗ Exception: {e}')

print('\n✓ Test complete!')
