import { db } from '@/lib/db';
import { resources, embeddings } from '@/lib/db/schema/resources';
import { generateEmbeddings } from '@/lib/ai/embedding';
import { z } from 'zod';
import { nanoid } from '@/lib/utils';

export const maxDuration = 120;

const uploadSchema = z.object({
  content: z.string().min(1),
  filename: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const validatedData = uploadSchema.parse(body);

    const resourceId = nanoid();

    const [resource] = await db
      .insert(resources)
      .values({
        id: resourceId,
        content: validatedData.content,
      })
      .returning();

    const embeddingsData = await generateEmbeddings(validatedData.content);

    await db.insert(embeddings).values(
      embeddingsData.map((embedding) => ({
        resourceId: resource.id,
        content: embedding.content,
        embedding: embedding.embedding,
      })),
    );

    return Response.json({
      success: true,
      filename: validatedData.filename || 'document',
      chunks_created: embeddingsData.length,
      message: `Successfully uploaded ${validatedData.filename || 'document'} with ${embeddingsData.length} chunk(s)`,
    });
  } catch (error) {
    console.error('Upload error:', error);

    if (error instanceof z.ZodError) {
      return Response.json(
        {
          success: false,
          message: 'Invalid request data',
          errors: error.errors,
        },
        { status: 400 }
      );
    }

    return Response.json(
      {
        success: false,
        message: 'Internal server error',
      },
      { status: 500 }
    );
  }
}
