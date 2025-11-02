import { NextResponse } from 'next/server';
import { getRecentSessions } from '@/lib/monitoring/session';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const limit = parseInt(searchParams.get('limit') || '20', 10);

    const sessions = await getRecentSessions(limit);

    return NextResponse.json({ sessions }, { status: 200 });
  } catch (error) {
    console.error('[GET /api/sessions] Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch sessions' },
      { status: 500 }
    );
  }
}
