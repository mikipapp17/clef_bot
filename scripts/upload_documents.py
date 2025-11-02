import os
import requests
from pathlib import Path
from tqdm import tqdm
import time

API_URL = os.getenv('API_URL', 'http://localhost:3000')
DOCUMENTS_DIR = Path(__file__).parent.parent / 'docs' / 'company-values'

def upload_document(content: str, filename: str) -> bool:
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

def process_documents():
    if not DOCUMENTS_DIR.exists():
        print(f'Documents directory not found: {DOCUMENTS_DIR}')
        return

    document_files = list(DOCUMENTS_DIR.rglob('*.md'))

    if not document_files:
        print('No document files found')
        return

    print(f'Found {len(document_files)} document files')
    print(f'API URL: {API_URL}')
    print(f'Starting upload...\n')

    successful = 0
    failed = 0

    for document_file in tqdm(document_files, desc='Uploading documents'):
        try:
            content = document_file.read_text(encoding='utf-8')

            if upload_document(content, document_file.name):
                successful += 1
            else:
                failed += 1

            time.sleep(0.5)

        except Exception as e:
            print(f'\nError processing {document_file.name}: {e}')
            failed += 1

    print(f'\n✓ Upload complete!')
    print(f'Successful: {successful}')
    print(f'Failed: {failed}')
    print(f'Total: {len(document_files)}')

if __name__ == '__main__':
    process_documents()
