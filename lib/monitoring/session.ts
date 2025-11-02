import { db } from '@/lib/db';
import { sessions, messages } from '@/lib/db/schema/monitoring';
import { eq, desc } from 'drizzle-orm';

interface CreateSessionParams {
  metadata?: Record<string, any>;
}

export const createSession = async (params?: CreateSessionParams) => {
  const [session] = await db
    .insert(sessions)
    .values({
      metadata: params?.metadata ? JSON.stringify(params.metadata) : null,
    })
    .returning();

  return session;
};

export const getSession = async (sessionId: string) => {
  const [session] = await db
    .select()
    .from(sessions)
    .where(eq(sessions.id, sessionId))
    .limit(1);

  return session || null;
};

interface SaveMessageParams {
  sessionId: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  promptTokens?: number;
  completionTokens?: number;
  totalTokens?: number;
}

export const saveMessage = async (params: SaveMessageParams) => {
  const [message] = await db
    .insert(messages)
    .values({
      sessionId: params.sessionId,
      role: params.role,
      content: params.content,
      promptTokens: params.promptTokens || null,
      completionTokens: params.completionTokens || null,
      totalTokens: params.totalTokens || null,
    })
    .returning();

  return message;
};

export const getMessages = async (sessionId: string) => {
  const messagesList = await db
    .select()
    .from(messages)
    .where(eq(messages.sessionId, sessionId))
    .orderBy(messages.timestamp);

  return messagesList;
};

interface UpdateSessionMetricsParams {
  sessionId: string;
  addTokens: number;
  addCost: number;
}

export const updateSessionMetrics = async (params: UpdateSessionMetricsParams) => {
  const session = await getSession(params.sessionId);
  if (!session) return null;

  const newTotalTokens = session.totalTokens + params.addTokens;
  const newTotalCost = (parseFloat(session.totalCost) + params.addCost).toString();

  const [updatedSession] = await db
    .update(sessions)
    .set({
      totalTokens: newTotalTokens,
      totalCost: newTotalCost,
      messageCount: session.messageCount + 1,
      updatedAt: new Date(),
    })
    .where(eq(sessions.id, params.sessionId))
    .returning();

  return updatedSession;
};

export const getRecentSessions = async (limit: number = 10) => {
  const recentSessions = await db
    .select()
    .from(sessions)
    .orderBy(desc(sessions.updatedAt))
    .limit(limit);

  return recentSessions;
};

export const getSessionWithMessages = async (sessionId: string) => {
  const session = await getSession(sessionId);
  if (!session) return null;

  const sessionMessages = await getMessages(sessionId);

  return {
    session,
    messages: sessionMessages,
  };
};

export const deleteSession = async (sessionId: string) => {
  await db.delete(messages).where(eq(messages.sessionId, sessionId));
  await db.delete(sessions).where(eq(sessions.id, sessionId));

  return { success: true };
};
