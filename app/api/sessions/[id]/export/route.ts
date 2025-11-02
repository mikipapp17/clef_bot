import { NextResponse } from 'next/server';
import { getSessionWithMessages } from '@/lib/monitoring/session';

export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const sessionId = params.id;

    const sessionData = await getSessionWithMessages(sessionId);

    if (!sessionData) {
      return NextResponse.json(
        { error: 'Session not found' },
        { status: 404 }
      );
    }

    const exportData = {
      session: {
        id: sessionData.session.id,
        createdAt: sessionData.session.createdAt,
        updatedAt: sessionData.session.updatedAt,
        messageCount: sessionData.session.messageCount,
        totalTokens: sessionData.session.totalTokens,
        totalCost: sessionData.session.totalCost,
      },
      messages: sessionData.messages.map(msg => ({
        id: msg.id,
        role: msg.role,
        content: msg.content,
        timestamp: msg.timestamp,
        promptTokens: msg.promptTokens,
        completionTokens: msg.completionTokens,
        totalTokens: msg.totalTokens,
      })),
      exportedAt: new Date().toISOString(),
    };

    const filename = `session-${sessionId}-${Date.now()}.json`;

    return new NextResponse(JSON.stringify(exportData, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error('[GET /api/sessions/[id]/export] Error:', error);
    return NextResponse.json(
      { error: 'Failed to export session' },
      { status: 500 }
    );
  }
}
