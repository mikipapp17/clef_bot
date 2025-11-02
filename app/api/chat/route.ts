import { createResource } from '@/lib/actions/resources';
import { google } from '@ai-sdk/google';
import {
    convertToModelMessages,
    streamText,
    tool,
    UIMessage,
    stepCountIs, generateText,
} from 'ai';
import { z } from 'zod';
import { findRelevantContent } from '@/lib/ai/embedding';
import { NextResponse } from 'next/server';
import { readFileSync } from 'fs';
import { join } from 'path';
import { trackRequest } from '@/lib/monitoring/tracker';
import { createSession, saveMessage, updateSessionMetrics, getSession } from '@/lib/monitoring/session';
import { db } from '@/lib/db';
import { sessions } from '@/lib/db/schema/monitoring';

export const maxDuration = 30;

const systemPrompt = readFileSync(
  join(process.cwd(), 'prompts', 'system-prompt.md'),
  'utf-8'
);

function extractTextContent(content: any): string {
  if (typeof content === 'string') {
    return content;
  } else if (Array.isArray(content)) {
    return content
      .filter((part: any) => part.type === 'text')
      .map((part: any) => part.text)
      .join('');
  }
  return '';
}

export async function POST(req: Request) {
  const body = await req.json();
  const { messages, sessionId: providedSessionId }: {
    messages: UIMessage[] | Array<{role: string, content: string}>,
    sessionId?: string
  } = body;

  const accept = req.headers.get('accept') ?? '';
  const wantsJson = accept.includes('application/json') &&
      !accept.includes('text/event-stream') &&
      !accept.includes('application/x-ndjson');

  let sessionId = providedSessionId;
  if (!sessionId) {
    const newSession = await createSession();
    sessionId = newSession.id;
  } else {
    const existingSession = await getSession(sessionId);
    if (!existingSession) {
      await db.insert(sessions).values({
        id: sessionId,
      });
    }
  }

  const modelMessages = Array.isArray(messages) && messages.length > 0 && 'content' in messages[0] && typeof messages[0].content === 'string'
    ? messages.map(m => {
        const msg = m as { role: string; content: string };
        return { role: msg.role as 'user' | 'assistant' | 'system', content: msg.content };
      })
    : convertToModelMessages(messages as UIMessage[]);

  const userMessage = modelMessages[modelMessages.length - 1];
  const userContent = extractTextContent(userMessage.content);

  await saveMessage({
    sessionId,
    role: 'user',
    content: userContent,
  });

  const startTime = Date.now();
  let firstTokenTime: number | undefined;
  let chunksRetrievedCount = 0;
  let assistantResponse = '';
  let rerankMetrics = {
    rerankUsed: false,
    rerankLatency: null as number | null,
    rerankSuccessful: false,
    chunksBefore: 0,
    chunksAfter: 0,
  };

  const common = {
      model: google('gemini-2.5-flash'),
      messages: modelMessages,
      stopWhen: stepCountIs(5),
      system: systemPrompt,
      tools: {
          addResource: tool({
              description: `add a resource to your knowledge base.
      If the user provides a random piece of knowledge unprompted, use this tool without asking for confirmation.`,
              inputSchema: z.object({
                  content: z
                      .string()
                      .describe('the content or resource to add to the knowledge base'),
              }),
              execute: async ({content}) => createResource({content}),
          }),
          getInformation: tool({
              description: `get information from your knowledge base to answer questions.`,
              inputSchema: z.object({
                  question: z.string().describe('the users question'),
              }),
              execute: async ({question}) => {
                  console.log('[getInformation] Searching for:', question);
                  const result = await findRelevantContent(question);
                  console.log('[getInformation] Found:', result.content.substring(0, 100));
                  chunksRetrievedCount = result.content.split('\n\n').filter(s => s.trim()).length;
                  rerankMetrics = result.metrics;
                  return result.content;
              },
          }),
      },
      onChunk: () => {
        if (!firstTokenTime) {
          firstTokenTime = Date.now();
        }
      },
      onFinish: async (event: any) => {
        console.log('[onFinish] Event:', JSON.stringify({
          usage: event.usage,
          experimental_providerMetadata: event.experimental_providerMetadata,
          text: event.text?.substring(0, 100)
        }));

        assistantResponse = event.text || '';

        const totalLatency = Date.now() - startTime;
        const firstTokenLatency = firstTokenTime ? firstTokenTime - startTime : undefined;

        const query = userContent;

        const usage = event.usage || event.experimental_providerMetadata?.google?.usage || {};
        const promptTokens = usage.promptTokens || usage.inputTokens || 0;
        const completionTokens = usage.completionTokens || usage.outputTokens || 0;
        const totalTokens = usage.totalTokens || 0;

        await saveMessage({
          sessionId,
          role: 'assistant',
          content: assistantResponse,
          promptTokens,
          completionTokens,
          totalTokens,
        });

        const inputCost = (promptTokens / 1000000) * 0.075;
        const outputCost = (completionTokens / 1000000) * 0.30;
        const totalCost = inputCost + outputCost;

        await updateSessionMetrics({
          sessionId,
          addTokens: totalTokens,
          addCost: totalCost,
        });

        await trackRequest({
          promptTokens,
          completionTokens,
          totalTokens,
          firstTokenLatency,
          totalLatency,
          model: 'gemini-2.5-flash',
          query,
          chunksRetrieved: chunksRetrievedCount,
          sessionId,
          rerankUsed: rerankMetrics.rerankUsed,
          rerankLatency: rerankMetrics.rerankLatency,
          rerankSuccessful: rerankMetrics.rerankSuccessful,
          chunksBefore: rerankMetrics.chunksBefore,
          chunksAfter: rerankMetrics.chunksAfter,
        });
      },
  } as const;

  if (wantsJson) {
      const { text, usage } = await generateText(common);

      const totalLatency = Date.now() - startTime;
      const query = userContent;

      const promptTokens = usage?.promptTokens || 0;
      const completionTokens = usage?.completionTokens || 0;
      const totalTokens = usage?.totalTokens || 0;

      await saveMessage({
        sessionId,
        role: 'assistant',
        content: text,
        promptTokens,
        completionTokens,
        totalTokens,
      });

      const inputCost = (promptTokens / 1000000) * 0.075;
      const outputCost = (completionTokens / 1000000) * 0.30;
      const totalCost = inputCost + outputCost;

      await updateSessionMetrics({
        sessionId,
        addTokens: totalTokens,
        addCost: totalCost,
      });

      await trackRequest({
        promptTokens,
        completionTokens,
        totalTokens,
        totalLatency,
        model: 'gemini-2.5-flash',
        query,
        chunksRetrieved: chunksRetrievedCount,
        sessionId,
        rerankUsed: rerankMetrics.rerankUsed,
        rerankLatency: rerankMetrics.rerankLatency,
        rerankSuccessful: rerankMetrics.rerankSuccessful,
        chunksBefore: rerankMetrics.chunksBefore,
        chunksAfter: rerankMetrics.chunksAfter,
      });

      return NextResponse.json(
          { answer: text, sessionId },
          { status: 200, headers: { 'Cache-Control': 'no-store' } },
      );
  }

  const result = streamText(common);
  return result.toUIMessageStreamResponse();
}