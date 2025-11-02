import { db } from '@/lib/db';
import { resources, embeddings } from '@/lib/db/schema/resources';
import { sql } from 'drizzle-orm';

async function checkDatabase() {
  try {
    const resourceCount = await db.select({ count: sql<number>`count(*)` }).from(resources);
    const embeddingCount = await db.select({ count: sql<number>`count(*)` }).from(embeddings);

    console.log('Database Status:');
    console.log('Resources:', resourceCount[0].count);
    console.log('Embeddings:', embeddingCount[0].count);

    if (resourceCount[0].count > 0) {
      const sampleResources = await db.select().from(resources).limit(3);
      console.log('\nSample resources:');
      sampleResources.forEach(r => {
        console.log(`- ID: ${r.id}, Content length: ${r.content?.length || 0} chars`);
      });
    }
  } catch (error) {
    console.error('Database check error:', error);
  } finally {
    process.exit(0);
  }
}

checkDatabase();
