import os
import requests
from pathlib import Path
from tqdm import tqdm
import time

API_URL = os.getenv('API_URL', 'http://localhost:3000')
RECIPES_DIR = Path(__file__).parent.parent / 'docs' / 'recipes'

def upload_recipe(content: str, filename: str) -> bool:
    try:
        response = requests.post(
            f'{API_URL}/api/documents/upload',
            json={'content': content, 'filename': filename},
            timeout=60
        )

        if response.status_code == 200:
            data = response.json()
            return data.get('success', False)
        else:
            print(f'\nError uploading {filename}: {response.status_code}')
            return False

    except requests.exceptions.RequestException as e:
        print(f'\nRequest failed for {filename}: {e}')
        return False

def process_recipes():
    if not RECIPES_DIR.exists():
        print(f'Recipes directory not found: {RECIPES_DIR}')
        return

    recipe_files = list(RECIPES_DIR.glob('*.md'))

    if not recipe_files:
        print('No recipe files found')
        return

    print(f'Found {len(recipe_files)} recipe files')
    print(f'API URL: {API_URL}')
    print(f'Starting upload...\n')

    successful = 0
    failed = 0

    for recipe_file in tqdm(recipe_files, desc='Uploading recipes'):
        try:
            content = recipe_file.read_text(encoding='utf-8')

            if upload_recipe(content, recipe_file.name):
                successful += 1
            else:
                failed += 1

            time.sleep(0.5)

        except Exception as e:
            print(f'\nError processing {recipe_file.name}: {e}')
            failed += 1

    print(f'\n✓ Upload complete!')
    print(f'Successful: {successful}')
    print(f'Failed: {failed}')
    print(f'Total: {len(recipe_files)}')

if __name__ == '__main__':
    process_recipes()
