import { db } from '@/lib/db';
import { resources, embeddings } from '@/lib/db/schema/resources';
import { generateEmbeddings } from '@/lib/ai/embedding';
import { nanoid } from '@/lib/utils';

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return Response.json(
        {
          success: false,
          message: 'No file provided',
        },
        { status: 400 }
      );
    }

    const filename = file.name;
    const fileExtension = filename.split('.').pop()?.toLowerCase();

    if (fileExtension !== 'md' && fileExtension !== 'txt') {
      return Response.json(
        {
          success: false,
          message: 'Invalid file type. Only .md and .txt files are supported',
        },
        { status: 400 }
      );
    }

    const fileContent = await file.text();

    if (!fileContent || fileContent.trim().length === 0) {
      return Response.json(
        {
          success: false,
          message: 'File is empty',
        },
        { status: 400 }
      );
    }

    const resourceId = nanoid();

    const [resource] = await db
      .insert(resources)
      .values({
        id: resourceId,
        content: fileContent,
      })
      .returning();

    const embeddingsData = await generateEmbeddings(fileContent);

    await db.insert(embeddings).values(
      embeddingsData.map((embedding) => ({
        resourceId: resource.id,
        content: embedding.content,
        embedding: embedding.embedding,
      })),
    );

    return Response.json({
      success: true,
      filename,
      chunks_created: embeddingsData.length,
      message: `Successfully uploaded ${filename} with ${embeddingsData.length} chunk(s)`,
    });
  } catch (error) {
    console.error('File upload error:', error);

    return Response.json(
      {
        success: false,
        message: 'Internal server error',
      },
      { status: 500 }
    );
  }
}
