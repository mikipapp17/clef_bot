import { openai } from '@ai-sdk/openai';
import { embed, embedMany } from 'ai';
import { cosineDistance, desc, gt, sql } from 'drizzle-orm';
import { CohereClient } from 'cohere-ai';

import { db } from '@/lib/db';
import { embeddings } from '@/lib/db/schema/resources';

const cohere = process.env.COHERE_API_KEY
  ? new CohereClient({ token: process.env.COHERE_API_KEY })
  : null;

const embeddingModel = openai.embedding('text-embedding-3-small');

const generateChunks = (input: string): string[] => {
  const trimmedInput = input.trim();

  const h1Match = trimmedInput.match(/^#\s+(.+)$/m);
  const documentTitle = h1Match ? h1Match[1].trim() : '';

  const sectionPattern = /^##\s+(.+?)$/gm;
  const matches = [...trimmedInput.matchAll(sectionPattern)];

  if (matches.length === 0) {
    return [trimmedInput];
  }

  const chunks: string[] = [];

  for (let i = 0; i < matches.length; i++) {
    const sectionTitle = matches[i][1].trim();
    const sectionStart = matches[i].index!;
    const sectionEnd = i < matches.length - 1
      ? matches[i + 1].index!
      : trimmedInput.length;

    const sectionContent = trimmedInput.slice(sectionStart, sectionEnd).trim();

    const chunkWithContext = documentTitle
      ? `Document: ${documentTitle}\n\n${sectionContent}`
      : sectionContent;

    chunks.push(chunkWithContext);
  }

  return chunks.length > 0 ? chunks : [trimmedInput];
};

export const generateEmbeddings = async (
  value: string,
): Promise<Array<{ embedding: number[]; content: string }>> => {
  const chunks = generateChunks(value);
  const { embeddings } = await embedMany({
    model: embeddingModel,
    values: chunks,
  });
  return embeddings.map((e, i) => ({ content: chunks[i], embedding: e }));
};

export const generateEmbedding = async (value: string): Promise<number[]> => {
  const input = value.replaceAll('\\n', ' ');
  const { embedding } = await embed({
    model: embeddingModel,
    value: input,
  });
  return embedding;
};

export const findRelevantContent = async (userQuery: string): Promise<{
  content: string;
  metrics: {
    rerankUsed: boolean;
    rerankLatency: number | null;
    rerankSuccessful: boolean;
    chunksBefore: number;
    chunksAfter: number;
  };
}> => {
  console.log('[findRelevantContent] Query:', userQuery);
  const userQueryEmbedded = await generateEmbedding(userQuery);
  console.log('[findRelevantContent] Embedding generated, length:', userQueryEmbedded.length);

  const similarity = sql<number>`1 - (${cosineDistance(
    embeddings.embedding,
    userQueryEmbedded,
  )})`;
  const similarGuides = await db
    .select({ content: embeddings.content, similarity })
    .from(embeddings)
    .where(gt(similarity, 0.4))
    .orderBy((t) => desc(t.similarity))
    .limit(15);

  console.log('[findRelevantContent] Similarity search found:', similarGuides.length);
  if (similarGuides.length > 0) {
    console.log('[findRelevantContent] Top similarity score:', similarGuides[0].similarity);
  }

  const chunksBefore = similarGuides.length;

  if (similarGuides.length === 0) {
    return {
      content: "No relevant information found in the knowledge base.",
      metrics: {
        rerankUsed: false,
        rerankLatency: null,
        rerankSuccessful: false,
        chunksBefore: 0,
        chunksAfter: 0,
      },
    };
  }

  if (!cohere) {
    console.log('[findRelevantContent] Cohere not configured, using similarity-only results');
    const fallbackContent = similarGuides.slice(0, 5).map(guide => guide.content).join('\n');
    return {
      content: fallbackContent,
      metrics: {
        rerankUsed: false,
        rerankLatency: null,
        rerankSuccessful: false,
        chunksBefore,
        chunksAfter: Math.min(5, similarGuides.length),
      },
    };
  }

  try {
    const rerankStartTime = Date.now();
    console.log('[findRelevantContent] Starting Cohere rerank...');

    const reranked = await cohere.v2.rerank({
      model: 'rerank-english-v3.0',
      query: userQuery,
      documents: similarGuides.map(guide => guide.content),
      topN: 5,
    });

    const rerankLatency = Date.now() - rerankStartTime;
    console.log('[findRelevantContent] Rerank completed in', rerankLatency, 'ms');
    console.log('[findRelevantContent] Reranked results count:', reranked.results.length);

    if (reranked.results.length === 0) {
      console.log('[findRelevantContent] No reranked results, fallback to similarity');
      const fallbackContent = similarGuides.slice(0, 5).map(guide => guide.content).join('\n');
      return {
        content: fallbackContent,
        metrics: {
          rerankUsed: true,
          rerankLatency,
          rerankSuccessful: false,
          chunksBefore,
          chunksAfter: Math.min(5, similarGuides.length),
        },
      };
    }

    const rerankedContent = reranked.results.map(result =>
      similarGuides[result.index].content
    );

    return {
      content: rerankedContent.join('\n'),
      metrics: {
        rerankUsed: true,
        rerankLatency,
        rerankSuccessful: true,
        chunksBefore,
        chunksAfter: reranked.results.length,
      },
    };
  } catch (error) {
    console.error('[findRelevantContent] Cohere rerank failed:', error);
    console.log('[findRelevantContent] Fallback to similarity-based results');
    const fallbackContent = similarGuides.slice(0, 5).map(guide => guide.content).join('\n');
    return {
      content: fallbackContent,
      metrics: {
        rerankUsed: true,
        rerankLatency: null,
        rerankSuccessful: false,
        chunksBefore,
        chunksAfter: Math.min(5, similarGuides.length),
      },
    };
  }
};