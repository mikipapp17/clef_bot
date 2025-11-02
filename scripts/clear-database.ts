import { db } from '../lib/db';
import { resources, embeddings } from '../lib/db/schema/resources';
import { sql } from 'drizzle-orm';

async function clearDatabase() {
  try {
    console.log('Checking current counts...');

    const embeddingsCount = await db.select({ count: sql<number>`count(*)` }).from(embeddings);
    const resourcesCount = await db.select({ count: sql<number>`count(*)` }).from(resources);

    console.log(`Current embeddings: ${embeddingsCount[0].count}`);
    console.log(`Current resources: ${resourcesCount[0].count}`);

    if (embeddingsCount[0].count === 0 && resourcesCount[0].count === 0) {
      console.log('\n✓ Database is already empty!');
      process.exit(0);
    }

    console.log('\nDeleting embeddings...');
    await db.delete(embeddings);

    console.log('Deleting resources...');
    await db.delete(resources);

    console.log(`\n✓ Successfully deleted all data!`);

    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

clearDatabase();
