'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useState, useEffect } from 'react';
import { MessageSquare, Clock, Coins, Trash2, Download } from 'lucide-react';

interface Session {
  id: string;
  createdAt: string;
  updatedAt: string;
  messageCount: number;
  totalTokens: number;
  totalCost: string;
}

interface Message {
  id: string;
  role: string;
  content: string;
  timestamp: string;
  promptTokens?: number | null;
  completionTokens?: number | null;
  totalTokens?: number | null;
}

export const SessionManagement = () => {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [selectedSession, setSelectedSession] = useState<{
    session: Session;
    messages: Message[];
  } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSessions();
  }, []);

  const fetchSessions = async () => {
    try {
      const res = await fetch('/api/sessions?limit=10');
      const data = await res.json();
      setSessions(data.sessions || []);
    } catch (error) {
      console.error('Failed to fetch sessions:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchSessionDetail = async (sessionId: string) => {
    try {
      const res = await fetch(`/api/sessions/${sessionId}`);
      const data = await res.json();
      setSelectedSession(data);
    } catch (error) {
      console.error('Failed to fetch session detail:', error);
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (!confirm('Are you sure you want to delete this session? This action cannot be undone.')) {
      return;
    }

    try {
      const res = await fetch(`/api/sessions/${sessionId}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        setSessions(sessions.filter(s => s.id !== sessionId));
        if (selectedSession?.session.id === sessionId) {
          setSelectedSession(null);
        }
        alert('Session deleted successfully');
      } else {
        alert('Failed to delete session');
      }
    } catch (error) {
      console.error('Failed to delete session:', error);
      alert('Failed to delete session');
    }
  };

  const handleExportSession = async (sessionId: string) => {
    try {
      const res = await fetch(`/api/sessions/${sessionId}/export`);

      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `session-${sessionId}-${Date.now()}.json`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      } else {
        alert('Failed to export session');
      }
    } catch (error) {
      console.error('Failed to export session:', error);
      alert('Failed to export session');
    }
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Session Management</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">Loading sessions...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Recent Sessions ({sessions.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {sessions.length === 0 ? (
              <p className="text-sm text-muted-foreground">No sessions yet</p>
            ) : (
              sessions.map((session) => (
                <div
                  key={session.id}
                  className="border rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <button
                    onClick={() => fetchSessionDetail(session.id)}
                    className="w-full text-left p-3"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <MessageSquare className="h-4 w-4 text-primary" />
                        <span className="text-sm font-medium">
                          {session.messageCount} messages
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span>{session.totalTokens.toLocaleString()} tokens</span>
                        <span>${parseFloat(session.totalCost).toFixed(4)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 mt-1 text-xs text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      {new Date(session.updatedAt).toLocaleString()}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1 font-mono">
                      {session.id.substring(0, 16)}...
                    </div>
                  </button>
                  <div className="flex items-center gap-2 p-2 border-t bg-muted/30">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleExportSession(session.id);
                      }}
                      className="flex items-center gap-1 h-7 text-xs"
                    >
                      <Download className="h-3 w-3" />
                      Export
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteSession(session.id);
                      }}
                      className="flex items-center gap-1 h-7 text-xs text-destructive hover:text-destructive"
                    >
                      <Trash2 className="h-3 w-3" />
                      Delete
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Session Messages</CardTitle>
            {selectedSession && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleExportSession(selectedSession.session.id)}
                  className="flex items-center gap-1"
                >
                  <Download className="h-3 w-3" />
                  Export JSON
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => handleDeleteSession(selectedSession.session.id)}
                  className="flex items-center gap-1"
                >
                  <Trash2 className="h-3 w-3" />
                  Delete
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {!selectedSession ? (
            <p className="text-sm text-muted-foreground">
              Select a session to view messages
            </p>
          ) : (
            <div className="space-y-3 max-h-[500px] overflow-y-auto">
              <div className="pb-3 border-b">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium">
                    {selectedSession.session.messageCount} messages
                  </span>
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <span>{selectedSession.session.totalTokens.toLocaleString()} tokens</span>
                    <span className="flex items-center gap-1">
                      <Coins className="h-3 w-3" />
                      ${parseFloat(selectedSession.session.totalCost).toFixed(4)}
                    </span>
                  </div>
                </div>
              </div>

              {selectedSession.messages.length === 0 ? (
                <p className="text-sm text-muted-foreground">No messages in this session</p>
              ) : (
                selectedSession.messages.map((message) => (
                  <div
                    key={message.id}
                    className={`p-3 rounded-lg ${
                      message.role === 'user'
                        ? 'bg-blue-500/10 border border-blue-500/20 ml-0 mr-8'
                        : 'bg-green-500/10 border border-green-500/20 mr-0 ml-8'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className={`text-xs font-semibold uppercase ${
                        message.role === 'user' ? 'text-blue-600' : 'text-green-600'
                      }`}>
                        {message.role === 'user' ? '👤 User' : '🤖 Assistant'}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {new Date(message.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="text-sm whitespace-pre-wrap break-words">
                      {message.content || '[Empty message]'}
                    </p>
                    {message.totalTokens !== null && message.totalTokens !== undefined && (
                      <div className="mt-2 text-xs text-muted-foreground flex items-center gap-2">
                        <span>Tokens: {message.promptTokens || 0} + {message.completionTokens || 0} = {message.totalTokens}</span>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
