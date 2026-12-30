import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared Gemini client for NEXUS AI text assistant
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {'User-Agent': 'aistudio-build'},
  },
});

// Dedicated v1beta media client for Lyria 4 music generation & multi-turn edits
const mediaBetaAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    timeout: 300_000,
    headers: {'User-Agent': 'aistudio-build'},
  },
});

// Dedicated v1beta audio client for Gemini 3.5 Transcribe & Gemini 3.8 Flash Lite TTS
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {'User-Agent': 'aistudio-build'},
  },
});

interface StoredTrack {
  buffer: Buffer;
  mimeType: string;
  createdAt: number;
  filename: string;
}

const audioCache = new Map<string, StoredTrack>();
const MAX_CACHED_TRACKS = 12;

function cacheAudioTrack(buffer: Buffer, mimeType: string, filename: string): string {
  const id = crypto.randomUUID();
  if (audioCache.size >= MAX_CACHED_TRACKS) {
    const oldestKey = audioCache.keys().next().value;
    if (oldestKey) {
      audioCache.delete(oldestKey);
    }
  }
  audioCache.set(id, {
    buffer,
    mimeType,
    createdAt: Date.now(),
    filename,
  });
  return id;
}

function normalizeAudioMimeType(rawMime?: string): 'audio/mpeg' | 'audio/wav' | null {
  if (!rawMime) return null;
  const lower = rawMime.toLowerCase().trim();
  if (lower === 'audio/mpeg' || lower === 'audio/mp3') return 'audio/mpeg';
  if (lower === 'audio/wav' || lower === 'audio/x-wav' || lower === 'audio/wave') {
    return 'audio/wav';
  }
  return null;
}

function formatApiError(err: unknown): {status: number; message: string} {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('api key')) {
    return {
      status: 403,
      message:
        'Chave de API inválida ou sem permissão. Verifique sua chave no painel Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'Limite de cota atingido ou modelo pago sem chave faturada. Para o Lyria 4, selecione uma chave de API com faturamento ativo em Settings > Secrets.',
    };
  }
  if (lower.includes('prohibited_content')) {
    return {
      status: 400,
      message:
        'Conteúdo não permitido pelo modelo. Para referências de áudio no Lyria 4, envie apenas faixas puramente instrumentais (sem vocais).',
    };
  }
  return {
    status: 500,
    message: raw || 'Erro inesperado ao comunicar com o serviço de IA.',
  };
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024,
  },
});

const NEXUS_AI_SYSTEM_INSTRUCTION = `Você é o NEXUS AI, o assistente inteligente 24h integrado ao sistema operacional virtual NEXUS DESKTOP MOBILE.
Responda em português do Brasil de forma clara, direta, útil e concisa (especialmente para comandos de voz rápidos).
Você pode executar ações reais no ambiente virtual NEXUS usando as ferramentas disponíveis sempre que o usuário pedir:
- abrir qualquer aplicativo (Excel/spreadsheet, Google Suite/google-suite, Word/word-editor, Slides/presentations, Paint/paint, Navegador/browser, Terminal/terminal, Agenda/agenda, Calculadora/calculator, Monitor PC/task-manager, Relógio/clock-tools, Gravador/voice-recorder, etc.);
- pesquisar qualquer assunto na internet abrindo o navegador em web_search;
- criar planilhas estilo Excel já preenchidas com dados e fórmulas (=SOMA, =MEDIA) via create_spreadsheet;
- criar pastas, criar anotações em Documentos, adicionar tarefas na Agenda e alterar aparência/tema/brilho.
Seja honesto sobre suas limitações: você opera no ambiente web/PWA NEXUS DESKTOP MOBILE e as rotinas automáticas rodam enquanto o sistema estiver aberto ou ao reabri-lo.`;

const NEXUS_SYSTEM_TOOLS = [
  {
    type: 'function' as const,
    name: 'open_app',
    description: 'Abre um aplicativo interno no NEXUS DESKTOP MOBILE.',
    parameters: {
      type: 'object',
      properties: {
        appId: {
          type: 'string',
          enum: [
            'my-computer',
            'file-manager',
            'documents',
            'browser',
            'calculator',
            'notepad',
            'gallery',
            'video-player',
            'settings',
            'downloads',
            'trash',
            'music-studio',
            'terminal',
            'agenda',
            'spreadsheet',
            'google-suite',
            'word-editor',
            'presentations',
            'paint',
            'task-manager',
            'clock-tools',
            'voice-recorder',
          ],
          description: 'Identificador do aplicativo a ser aberto.',
        },
      },
      required: ['appId'],
    },
  },
  {
    type: 'function' as const,
    name: 'web_search',
    description: 'Realiza uma pesquisa rápida no Google ou abre um site diretamente no Navegador do NEXUS.',
    parameters: {
      type: 'object',
      properties: {
        query: {type: 'string', description: 'Termo de pesquisa no Google.'},
        url: {type: 'string', description: 'URL HTTPS direta opcional (ex: https://www.youtube.com).'},
      },
      required: ['query'],
    },
  },
  {
    type: 'function' as const,
    name: 'create_spreadsheet',
    description: 'Cria e abre uma planilha no NEXUS Planilhas (Excel) preenchida com colunas, linhas e fórmulas como =SOMA(B2:B5).',
    parameters: {
      type: 'object',
      properties: {
        title: {type: 'string', description: 'Nome da planilha (ex: Controle de Gastos).'},
        rows: {
          type: 'array',
          description: 'Linhas da tabela como matriz 2D de textos/números/fórmulas.',
          items: {
            type: 'array',
            items: {type: 'string'},
          },
        },
      },
      required: ['title', 'rows'],
    },
  },
  {
    type: 'function' as const,
    name: 'create_folder',
    description: 'Cria uma nova pasta no armazenamento virtual do NEXUS.',
    parameters: {
      type: 'object',
      properties: {
        name: {type: 'string', description: 'Nome da pasta a ser criada.'},
        location: {
          type: 'string',
          enum: ['documents', 'desktop'],
          description: 'Onde criar: documents (Documentos) ou desktop (Área de Trabalho).',
        },
      },
      required: ['name'],
    },
  },
  {
    type: 'function' as const,
    name: 'create_note',
    description: 'Cria um arquivo de texto em Documentos e abre no Bloco de Notas.',
    parameters: {
      type: 'object',
      properties: {
        title: {type: 'string', description: 'Título do arquivo (ex: Resumo.txt).'},
        content: {type: 'string', description: 'Conteúdo completo da anotação.'},
      },
      required: ['title', 'content'],
    },
  },
  {
    type: 'function' as const,
    name: 'update_appearance',
    description: 'Altera tema, papel de parede, cor de destaque ou brilho da interface do NEXUS.',
    parameters: {
      type: 'object',
      properties: {
        theme: {type: 'string', enum: ['dark', 'light']},
        wallpaperId: {
          type: 'string',
          enum: ['obsidian-wave', 'orbital-horizon', 'basalt-grid', 'pure-oled'],
        },
        accentPreset: {
          type: 'string',
          enum: ['neon-blue', 'polar-cyan', 'electric-indigo', 'emerald-pulse'],
        },
        brightness: {type: 'number', description: 'Brilho entre 55 e 115.'},
      },
    },
  },
  {
    type: 'function' as const,
    name: 'add_agenda_task',
    description: 'Adiciona uma nova tarefa na Agenda e Tarefas do NEXUS.',
    parameters: {
      type: 'object',
      properties: {
        title: {type: 'string', description: 'Descrição da tarefa.'},
        dueDate: {type: 'string', description: 'Data no formato YYYY-MM-DD.'},
        priority: {type: 'string', enum: ['baixa', 'media', 'alta']},
      },
      required: ['title'],
    },
  },
];

async function startServer() {
  const app = express();
  app.use(express.json({limit: '4mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({status: 'ok', service: 'nexus-desktop-mobile'});
  });

  // Server-side audio transcription for quick voice commands (Gemini 3.5 Transcribe)
  app.post('/api/ai/transcribe', upload.single('audio'), async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({error: 'Chave GEMINI_API_KEY não configurada.'});
      }
      if (!req.file?.buffer) {
        return res.status(400).json({error: 'Envie um arquivo de áudio para transcrever.'});
      }
      const base64Audio = req.file.buffer.toString('base64');
      const mimeType = req.file.mimetype || 'audio/webm';
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: base64Audio,
            mime_type: mimeType,
          },
          {
            type: 'text',
            text: 'Transcreva exatamente o comando falado em português do Brasil. Retorne apenas a transcrição.',
          },
        ],
        stream: false,
        store: false,
      });
      const transcript = interaction.output_text?.trim() ?? '';
      return res.json({transcript});
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({error: formatted.message});
    }
  });

  // Server-side natural voice reply (Gemini 3.8 Flash Lite TTS)
  app.post('/api/ai/tts', async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({error: 'Chave GEMINI_API_KEY não configurada.'});
      }
      const {text} = req.body as {text?: string};
      const clean = typeof text === 'string' ? text.trim().slice(0, 420) : '';
      if (!clean) {
        return res.status(400).json({error: 'Texto vazio para síntese de voz.'});
      }
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: clean,
        response_format: {type: 'audio'},
        generation_config: {
          speech_config: [
            {
              language: 'pt-BR',
              voice: 'Kore',
            },
          ],
        },
        stream: false,
        store: false,
      });
      const audioBase64 = interaction.output_audio?.data;
      if (!audioBase64) {
        return res.status(502).json({error: 'Não foi possível gerar áudio de resposta.'});
      }
      return res.json({audioBase64, mimeType: 'audio/wav'});
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({error: formatted.message});
    }
  });

  // NEXUS AI multi-turn chat endpoint with Interactions API system command tools
  app.post('/api/ai/chat', async (req, res) => {
    try {
      const {message, history} = req.body as {
        message?: string;
        history?: Array<{role: 'user' | 'assistant'; text: string}>;
      };

      const trimmed = typeof message === 'string' ? message.trim() : '';
      if (!trimmed) {
        return res.status(400).json({error: 'Digite uma mensagem antes de enviar.'});
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error:
            'A chave GEMINI_API_KEY não está configurada no servidor. Configure-a em Settings > Secrets.',
        });
      }

      const validHistory = Array.isArray(history)
        ? history
            .filter(
              (item) =>
                item &&
                (item.role === 'user' || item.role === 'assistant') &&
                typeof item.text === 'string' &&
                item.text.trim().length > 0
            )
            .slice(-12)
        : [];

      const turnInputSteps = [
        ...validHistory.map((item) =>
          item.role === 'user'
            ? {
                type: 'user_input' as const,
                content: [{type: 'text' as const, text: item.text}],
              }
            : {
                type: 'model_output' as const,
                content: [{type: 'text' as const, text: item.text}],
              }
        ),
        {
          type: 'user_input' as const,
          content: [{type: 'text' as const, text: trimmed}],
        },
      ];

      const interaction1 = await ai.interactions.create({
        model: 'gemini-helium',
        input: validHistory.length === 0 ? trimmed : (turnInputSteps as unknown as string),
        system_instruction: NEXUS_AI_SYSTEM_INSTRUCTION,
        tools: NEXUS_SYSTEM_TOOLS,
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const functionCalls = (interaction1.steps ?? []).filter(
        (step): step is Extract<typeof step, {type: 'function_call'}> =>
          step.type === 'function_call'
      );

      const actions: Array<Record<string, unknown>> = [];
      let reply = interaction1.output_text?.trim() ?? '';

      if (functionCalls.length > 0) {
        const resultSteps = functionCalls.map((call) => {
          const args = (call.arguments ?? {}) as Record<string, unknown>;
          actions.push({type: call.name, ...args});
          return {
            type: 'function_result' as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify({status: 'queued_for_desktop_execution', args}),
          };
        });

        const interaction2 = await ai.interactions.create({
          model: 'gemini-helium',
          input: [
            ...turnInputSteps,
            ...(interaction1.steps ?? []),
            ...resultSteps,
          ] as unknown as string,
          system_instruction: NEXUS_AI_SYSTEM_INSTRUCTION,
          tools: NEXUS_SYSTEM_TOOLS,
          generation_config: {
            thinking_level: 'low',
          },
          store: false,
        });

        reply =
          interaction2.output_text?.trim() ||
          'Comando executado no ambiente NEXUS DESKTOP MOBILE.';
      }

      if (!reply) {
        return res.status(502).json({
          error: 'O assistente não retornou texto nesta resposta. Tente reformular sua pergunta.',
        });
      }

      return res.json({reply, actions});
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({error: formatted.message});
    }
  });

  // Lyria 4 Music Generation & Multi-Turn Editing endpoint
  app.post('/api/music/generate', upload.single('referenceAudio'), async (req, res) => {
    try {
      const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
      const format = req.body?.format === 'wav' ? 'wav' : 'mp3';
      const previousInteractionId =
        typeof req.body?.previousInteractionId === 'string' &&
        req.body.previousInteractionId.trim().length > 0
          ? req.body.previousInteractionId.trim()
          : undefined;

      if (!prompt) {
        return res.status(400).json({error: 'Descreva o estilo ou a edição musical desejada.'});
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error:
            'A chave GEMINI_API_KEY não está configurada. Para usar o Lyria 4, adicione uma chave de API com faturamento ativo em Settings > Secrets.',
        });
      }

      let inputContent: unknown = prompt;

      if (req.file && !previousInteractionId) {
        const normalizedMime = normalizeAudioMimeType(req.file.mimetype);
        if (!normalizedMime) {
          return res.status(400).json({
            error: 'Formato de áudio de referência não suportado. Envie um arquivo MP3 ou WAV instrumental.',
          });
        }

        const audioRef = await mediaBetaAi.files.upload({
          file: new Blob([new Uint8Array(req.file.buffer)], {type: normalizedMime}),
          config: {mimeType: normalizedMime},
        });
        if (!audioRef.uri) {
          throw new Error('Falha ao enviar o áudio de referência para o Lyria 4.');
        }

        const refMimeType =
          audioRef.mimeType === 'audio/mpeg' || audioRef.mimeType === 'audio/wav'
            ? audioRef.mimeType
            : normalizedMime;

        inputContent = [
          {type: 'text', text: prompt},
          {type: 'audio', uri: audioRef.uri, mime_type: refMimeType},
        ];
      }

      const interaction = await mediaBetaAi.interactions.create({
        model: 'lyria-4',
        input: inputContent as string,
        stream: false,
        ...(previousInteractionId ? {previous_interaction_id: previousInteractionId} : {}),
        ...(format === 'wav'
          ? {
              response_format: {
                type: 'audio' as const,
                mime_type: 'audio/wav' as const,
              },
            }
          : {}),
      });

      const generatedAudio = interaction.output_audio;
      if (!generatedAudio?.data) {
        return res.status(502).json({
          error: `Nenhum áudio foi retornado pelo Lyria 4 (status: ${interaction.status ?? 'desconhecido'}).`,
        });
      }

      const mimeType = generatedAudio.mime_type || (format === 'wav' ? 'audio/wav' : 'audio/mpeg');
      const ext = mimeType.includes('wav') ? 'wav' : 'mp3';
      const safeName = `nexus_track_${Date.now()}.${ext}`;
      const audioBuffer = Buffer.from(generatedAudio.data, 'base64');
      const audioId = cacheAudioTrack(audioBuffer, mimeType, safeName);

      return res.json({
        interactionId: interaction.id,
        audioId,
        audioUrl: `/api/music/audio/${audioId}`,
        mimeType,
        filename: safeName,
        sizeBytes: audioBuffer.length,
        lyrics: interaction.output_text ?? '',
      });
    } catch (err) {
      const formatted = formatApiError(err);
      return res.status(formatted.status).json({error: formatted.message});
    }
  });

  // Binary audio delivery for MP3 / WAV tracks generated by Lyria 4
  app.get('/api/music/audio/:id', (req, res) => {
    const track = audioCache.get(req.params.id);
    if (!track) {
      return res.status(404).json({error: 'Faixa de áudio expirada ou não encontrada.'});
    }
    res.setHeader('Content-Type', track.mimeType);
    res.setHeader('Content-Length', String(track.buffer.length));
    res.setHeader('Content-Disposition', `inline; filename="${track.filename}"`);
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return res.send(track.buffer);
  });

  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NEXUS DESKTOP MOBILE server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
