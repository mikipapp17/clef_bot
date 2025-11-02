import os
import psycopg2
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv('DATABASE_URL', 'postgres://postgres:postgres@localhost:5432/rag_starter')

def clear_database():
    try:
        conn = psycopg2.connect(DATABASE_URL)
        cur = conn.cursor()

        print("Checking current counts...")
        cur.execute("SELECT COUNT(*) FROM embeddings")
        embeddings_count = cur.fetchone()[0]
        cur.execute("SELECT COUNT(*) FROM resources")
        resources_count = cur.fetchone()[0]

        print(f"Current embeddings: {embeddings_count}")
        print(f"Current resources: {resources_count}")

        if embeddings_count == 0 and resources_count == 0:
            print("\nDatabase is already empty!")
            return

        response = input(f"\nAre you sure you want to delete all {embeddings_count} embeddings and {resources_count} resources? (yes/no): ")

        if response.lower() != 'yes':
            print("Operation cancelled.")
            return

        print("\nDeleting embeddings...")
        cur.execute("DELETE FROM embeddings")
        deleted_embeddings = cur.rowcount

        print("Deleting resources...")
        cur.execute("DELETE FROM resources")
        deleted_resources = cur.rowcount

        conn.commit()

        print(f"\n✓ Successfully deleted {deleted_embeddings} embeddings and {deleted_resources} resources!")

        cur.close()
        conn.close()

    except Exception as e:
        print(f"Error: {e}")

if __name__ == '__main__':
    clear_database()
