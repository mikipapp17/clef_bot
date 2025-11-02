'use client';

import { useChat } from '@ai-sdk/react';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { BarChart3, Upload, MessageSquarePlus } from 'lucide-react';

export default function Chat() {
  const [input, setInput] = useState('');
  const [expandedTools, setExpandedTools] = useState<Record<string, boolean>>({});
  const [sessionId, setSessionId] = useState<string | null>(null);

  useEffect(() => {
    const storedSessionId = localStorage.getItem('chatSessionId');
    if (storedSessionId) {
      setSessionId(storedSessionId);
    } else {
      const newSessionId = `session_${Date.now()}_${Math.random().toString(36).substring(7)}`;
      setSessionId(newSessionId);
      localStorage.setItem('chatSessionId', newSessionId);
    }
  }, []);

  const { messages, sendMessage, setMessages } = useChat({
    body: { sessionId },
  });

  const handleNewChat = () => {
    if (confirm('Start a new conversation? Current chat will be saved in your session history.')) {
      const newSessionId = `session_${Date.now()}_${Math.random().toString(36).substring(7)}`;
      setSessionId(newSessionId);
      localStorage.setItem('chatSessionId', newSessionId);
      setMessages([]);
    }
  };

  const toggleToolDetails = (messageId: string, partIndex: number) => {
    const key = `${messageId}-${partIndex}`;
    setExpandedTools(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  return (
    <div className="flex flex-col w-full max-w-2xl py-24 mx-auto stretch">
      <div className="fixed top-4 right-4 flex gap-2">
        <button
          onClick={handleNewChat}
          className="flex items-center gap-2 px-4 py-2 text-sm bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors"
        >
          <MessageSquarePlus className="h-4 w-4" />
          New Chat
        </button>
        <Link
          href="/upload"
          className="flex items-center gap-2 px-4 py-2 text-sm bg-white border rounded-lg hover:bg-gray-50 transition-colors"
        >
          <Upload className="h-4 w-4" />
          Upload Documents
        </Link>
        <Link
          href="/monitoring"
          className="flex items-center gap-2 px-4 py-2 text-sm bg-white border rounded-lg hover:bg-gray-50 transition-colors"
        >
          <BarChart3 className="h-4 w-4" />
          Monitoring Dashboard
        </Link>
      </div>

      <div className="space-y-4">
        {messages.map(m => {
          const textParts = m.parts.filter(p => p.type === 'text');
          const toolParts = m.parts.filter(p => p.type.startsWith('tool-'));
          
          return (
            <div key={m.id} className="whitespace-pre-wrap">
              <div>
                <div className="font-bold mb-2">{m.role}</div>
                
                {/* Show text content naturally */}
                {textParts.map((part, index) => (
                  <p key={index} className="mb-2">{part.text}</p>
                ))}
                
                {/* Show collapsible tool details */}
                {toolParts.length > 0 && (
                  <details className="mt-2">
                    <summary className="cursor-pointer text-sm text-gray-600 hover:text-gray-800">
                      ▶ Show how I found this ({toolParts.length} tool call{toolParts.length !== 1 ? 's' : ''})
                    </summary>
                    <div className="mt-2 pl-4 border-l-2 border-gray-200 space-y-2">
                      {toolParts.map((part, index) => {
                        const hasState = 'state' in part;
                        const state = hasState ? (part as any).state : undefined;
                        const input = 'input' in part ? (part as any).input : undefined;
                        const output = 'output' in part ? (part as any).output : undefined;

                        return (
                          <div key={index} className="text-sm">
                            <p className="font-medium">
                              {state === 'output-available' ? 'Called' : 'Calling'}{' '}
                              {part.type.replace('tool-', '')}
                            </p>
                            <pre className="my-1 bg-zinc-100 p-2 rounded-sm text-xs overflow-x-auto">
                              Input: {JSON.stringify(input, null, 2)}
                            </pre>
                            {state === 'output-available' && output ? (
                              <pre className="my-1 bg-green-100 p-2 rounded-sm text-xs overflow-x-auto">
                                Output: {typeof output === 'string' ? output : JSON.stringify(output, null, 2)}
                              </pre>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </details>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <form
        onSubmit={e => {
          e.preventDefault();
          sendMessage({ text: input });
          setInput('');
        }}
      >
        <input
          className="fixed bottom-0 w-full max-w-md p-2 mb-8 border border-gray-300 rounded shadow-xl"
          value={input}
          placeholder="Say something..."
          onChange={e => setInput(e.currentTarget.value)}
        />
      </form>
    </div>
  );
}
