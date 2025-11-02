import { db } from '../lib/db';
import { resources, embeddings } from '../lib/db/schema/resources';
import { sql } from 'drizzle-orm';

async function checkDatabase() {
  try {
    const embeddingsCount = await db.select({ count: sql<number>`count(*)` }).from(embeddings);
    const resourcesCount = await db.select({ count: sql<number>`count(*)` }).from(resources);

    console.log(`Resources: ${resourcesCount[0].count}`);
    console.log(`Embeddings: ${embeddingsCount[0].count}`);

    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

checkDatabase();
