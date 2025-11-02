import { NextResponse } from 'next/server';
import { getSessionWithMessages, deleteSession } from '@/lib/monitoring/session';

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

    return NextResponse.json(sessionData, { status: 200 });
  } catch (error) {
    console.error('[GET /api/sessions/[id]] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch session' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const sessionId = params.id;

    await deleteSession(sessionId);

    return NextResponse.json(
      { success: true, message: 'Session deleted successfully' },
      { status: 200 }
    );
  } catch (error) {
    console.error('[DELETE /api/sessions/[id]] Error:', error);
    return NextResponse.json(
      { error: 'Failed to delete session' },
      { status: 500 }
    );
  }
}
