import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality, type LiveServerMessage } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_VOICES = new Set(['Zephyr', 'Puck', 'Charon', 'Kore', 'Fenrir']);

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function safeSend(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  const server = http.createServer(app);

  // ---------------------------------------------------------------------------
  // 1. Google Search Grounding Endpoint (gemini-4-hydrogen + googleSearch)
  // ---------------------------------------------------------------------------
  app.post('/api/research', async (req, res) => {
    try {
      const { query, projectContext, userRole, history } = req.body as {
        query?: string;
        projectContext?: string;
        userRole?: string;
        history?: Array<{ role: 'user' | 'model'; text: string }>;
      };

      if (!query || typeof query !== 'string' || !query.trim()) {
        res.status(400).json({ error: 'A research query is required.' });
        return;
      }

      const ai = getGenAIClient();

      const systemInstructionParts = [
        'You are a senior enterprise project management researcher integrated into Nexus PMS.',
        'Use Google Search grounding to retrieve up-to-date, accurate facts, industry benchmarks, compliance updates, technical standards, and delivery best practices.',
        'Structure answers cleanly with concise headings, bullet points, and actionable recommendations tailored to project teams.',
        'Never fabricate URLs or citations—rely strictly on retrieved search results.',
      ];

      if (userRole) {
        systemInstructionParts.push(`Active user role: ${userRole}.`);
      }
      if (projectContext && typeof projectContext === 'string' && projectContext.trim()) {
        systemInstructionParts.push(`Current PMS project context:\n${projectContext.trim()}`);
      }

      const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];

      if (Array.isArray(history)) {
        for (const item of history.slice(-8)) {
          if (
            item &&
            (item.role === 'user' || item.role === 'model') &&
            typeof item.text === 'string' &&
            item.text.trim()
          ) {
            contents.push({
              role: item.role,
              parts: [{ text: item.text.trim() }],
            });
          }
        }
      }

      contents.push({
        role: 'user',
        parts: [{ text: query.trim() }],
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          tools: [{ googleSearch: {} }],
          systemInstruction: systemInstructionParts.join('\n\n'),
        },
      });

      const text = response.text ?? '';
      const groundingMetadata = response.candidates?.[0]?.groundingMetadata;

      const sourceMap = new Map<string, { title: string; uri: string }>();
      const chunks = groundingMetadata?.groundingChunks ?? [];
      for (const chunk of chunks) {
        const uri = chunk.web?.uri;
        if (uri && !sourceMap.has(uri)) {
          sourceMap.set(uri, {
            title: chunk.web?.title || uri,
            uri,
          });
        }
      }

      const searchQueries = Array.isArray(groundingMetadata?.webSearchQueries)
        ? groundingMetadata.webSearchQueries.filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
        : [];

      res.json({
        text,
        sources: Array.from(sourceMap.values()),
        searchQueries,
      });
    } catch (err: unknown) {
      const error = err as { status?: number; message?: string };
      const status = typeof error?.status === 'number' && error.status >= 400 && error.status < 600
        ? error.status
        : 500;
      const message = error?.message || 'Failed to complete grounded research request.';
      console.error('[/api/research] Error:', message);
      res.status(status).json({ error: message });
    }
  });

  // ---------------------------------------------------------------------------
  // 2. Real-time Voice Assistant WebSocket Bridge (gemini-3.8-live)
  // ---------------------------------------------------------------------------
  const wss = new WebSocketServer({ server, path: '/api/live' });

  wss.on('connection', (ws: WebSocket) => {
    let sessionPromise: Promise<Awaited<ReturnType<GoogleGenAI['live']['connect']>>> | null = null;
    let activeSession: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null = null;
    let isClosing = false;

    const cleanupSession = () => {
      if (isClosing) return;
      isClosing = true;
      if (activeSession) {
        try {
          activeSession.close();
        } catch {
          // Ignore close errors during teardown
        }
        activeSession = null;
      } else if (sessionPromise) {
        sessionPromise
          .then((sess) => {
            try {
              sess.close();
            } catch {
              // Ignore close errors during teardown
            }
          })
          .catch(() => {});
      }
      sessionPromise = null;
    };

    ws.on('message', async (raw) => {
      let msg: { type?: string; voiceName?: string; contextSummary?: string; data?: string; text?: string };
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        safeSend(ws, { type: 'error', message: 'Invalid JSON payload.' });
        return;
      }

      if (msg.type === 'setup') {
        if (sessionPromise || activeSession) return;

        try {
          const ai = getGenAIClient();
          const selectedVoice =
            typeof msg.voiceName === 'string' && ALLOWED_VOICES.has(msg.voiceName)
              ? msg.voiceName
              : 'Zephyr';

          const contextBlock =
            typeof msg.contextSummary === 'string' && msg.contextSummary.trim()
              ? `\n\nLive Nexus PMS Workspace Snapshot:\n${msg.contextSummary.trim()}`
              : '';

          const systemInstruction =
            'You are the Nexus PMS Live Voice Assistant—a crisp, collaborative project management partner. ' +
            'Help the user review project status, spot overdue or blocked tasks, prioritize upcoming milestones, assess team workload, and draft standup updates or executive summaries. ' +
            'Speak naturally, concisely, and conversationally as if on a live voice call—keep responses focused and easy to listen to without reading markdown symbols aloud.' +
            contextBlock;

          sessionPromise = ai.live.connect({
            model: 'gemini-3.8-live',
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: selectedVoice,
                  },
                },
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              systemInstruction,
            },
            callbacks: {
              onopen: () => {
                safeSend(ws, { type: 'ready' });
              },
              onmessage: (serverMsg: LiveServerMessage) => {
                const content = serverMsg.serverContent;
                if (!content) return;

                if (content.interrupted) {
                  safeSend(ws, { type: 'interrupted' });
                }

                if (content.modelTurn?.parts) {
                  for (const part of content.modelTurn.parts) {
                    if (part.inlineData?.data) {
                      safeSend(ws, { type: 'audio', data: part.inlineData.data });
                    }
                  }
                }

                if (content.inputTranscription?.text) {
                  safeSend(ws, {
                    type: 'inputTranscript',
                    text: content.inputTranscription.text,
                  });
                }

                if (content.outputTranscription?.text) {
                  safeSend(ws, {
                    type: 'outputTranscript',
                    text: content.outputTranscription.text,
                  });
                }

                if (content.turnComplete) {
                  safeSend(ws, { type: 'turnComplete' });
                }
              },
              onerror: (err: unknown) => {
                const message =
                  err instanceof Error
                    ? err.message
                    : (err as { message?: string })?.message || 'Live voice session encountered an error.';
                console.error('[/api/live] Gemini session error:', message);
                safeSend(ws, { type: 'error', message });
              },
              onclose: (event: { reason?: string }) => {
                if (!isClosing) {
                  safeSend(ws, {
                    type: 'closed',
                    reason: event?.reason || 'Voice session ended.',
                  });
                }
              },
            },
          });

          activeSession = await sessionPromise;
          if (isClosing && activeSession) {
            activeSession.close();
            activeSession = null;
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Unable to start live voice session.';
          console.error('[/api/live] Setup failed:', message);
          safeSend(ws, { type: 'error', message });
          cleanupSession();
        }
        return;
      }

      if (msg.type === 'audio' && typeof msg.data === 'string') {
        if (!sessionPromise) return;
        try {
          const sess = activeSession ?? (await sessionPromise);
          if (!isClosing && sess) {
            sess.sendRealtimeInput({
              audio: {
                data: msg.data,
                mimeType: 'audio/pcm;rate=16000',
              },
            });
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to stream audio input.';
          safeSend(ws, { type: 'error', message });
        }
        return;
      }

      if (msg.type === 'text' && typeof msg.text === 'string' && msg.text.trim()) {
        if (!sessionPromise) return;
        try {
          const sess = activeSession ?? (await sessionPromise);
          if (!isClosing && sess) {
            sess.sendRealtimeInput({ text: msg.text.trim() });
          }
        } catch (err: unknown) {
          const message = err instanceof Error ? err.message : 'Failed to send text prompt.';
          safeSend(ws, { type: 'error', message });
        }
        return;
      }

      if (msg.type === 'stop') {
        cleanupSession();
      }
    });

    ws.on('close', () => {
      cleanupSession();
    });

    ws.on('error', () => {
      cleanupSession();
    });
  });

  // ---------------------------------------------------------------------------
  // 3. Vite Middleware (Dev) or Static Assets (Production)
  // ---------------------------------------------------------------------------
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Nexus PMS server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
