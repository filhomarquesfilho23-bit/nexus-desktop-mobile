import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Bot,
  CheckCircle2,
  Clock,
  FilePlus2,
  Loader2,
  Mic,
  MicOff,
  Play,
  Plus,
  Send,
  Trash2,
  Volume2,
  VolumeX,
  WifiOff,
  Zap,
} from 'lucide-react';
import {ROOT_FOLDER_IDS} from '../../data/apps';
import {useOS} from '../../context/OSContext';
import {useOnlineStatus} from '../../hooks/usePWAInstall';
import {speakAssistantText, useVoiceInput} from '../../hooks/useVoiceInput';
import {formatRoutineInterval} from '../../utils/autopilot';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  executedActions?: string[];
  timestamp: number;
}

const STARTER_PROMPTS = [
  'Crie uma planilha Excel de controle financeiro com fórmula de soma',
  'Pesquise previsão do tempo hoje no Google',
  'Crie a pasta Trabalho na Área de Trabalho e adicione tarefa Revisar metas',
  'Mude o papel de parede para Horizonte Orbital e cor Esmeralda',
];

export const NexusAIApp: React.FC = () => {
  const {
    createFileAction,
    openApp,
    runAssistantCommand,
    routines,
    autopilotEnabled,
    activityLogs,
    runningRoutineId,
    toggleAutopilot,
    toggleRoutine,
    addRoutine,
    deleteRoutine,
    runRoutineNow,
    showToast,
  } = useOS();
  const isOnline = useOnlineStatus();

  const [activeTab, setActiveTab] = useState<'chat' | 'autopilot'>('chat');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-msg',
      role: 'assistant',
      text: 'Olá! Sou o NEXUS AI 24h. Fale pelo microfone ou digite o que precisa: posso pesquisar na web, criar planilhas no Excel, organizar pastas, escrever notas, abrir qualquer app do Google ou do PC e executar rotinas automáticas na aba Autopiloto 24h.',
      timestamp: Date.now(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // New routine form state
  const [routineTitle, setRoutineTitle] = useState('');
  const [routinePrompt, setRoutinePrompt] = useState('');
  const [routineInterval, setRoutineInterval] = useState(60);

  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [messages, loading]);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || loading) return;

      if (!isOnline) {
        setErrorMsg('Sem conexão com a internet. Conecte-se para conversar com o NEXUS AI.');
        return;
      }

      setErrorMsg(null);
      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        text,
        timestamp: Date.now(),
      };

      const historyPayload = messages
        .filter((m) => m.id !== 'welcome-msg')
        .map((m) => ({role: m.role, text: m.text}));

      setMessages((prev) => [...prev, userMsg]);
      setInput('');
      setLoading(true);

      try {
        const result = await runAssistantCommand(text, 'chat', historyPayload);
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            role: 'assistant',
            text: result.reply,
            executedActions: result.executedLogs.length > 0 ? result.executedLogs : undefined,
            timestamp: Date.now(),
          },
        ]);
        if (speakReplies) {
          void speakAssistantText(result.reply);
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Erro ao comunicar com o assistente.');
      } finally {
        setLoading(false);
      }
    },
    [loading, isOnline, messages, runAssistantCommand, speakReplies]
  );

  const {listening, transcribing, interimText, startListening} = useVoiceInput({
    onTranscript: (spoken) => {
      void sendMessage(spoken);
    },
    onError: (msg) => setErrorMsg(msg),
  });

  const handleSaveToNotepad = (text: string) => {
    const filename = `NEXUS_AI_${new Date().toLocaleTimeString('pt-BR').replace(/:/g, '-')}.txt`;
    const res = createFileAction(ROOT_FOLDER_IDS.DOCUMENTS, filename, 'text', {
      content: text,
      mimeType: 'text/plain',
    });
    if (res.created) {
      showToast(`Resposta salva em Documentos como "${filename}".`, 'success');
      openApp('notepad', {fileId: res.created.id});
    }
  };

  const handleAddRoutine = (e: React.FormEvent) => {
    e.preventDefault();
    if (!routineTitle.trim() || !routinePrompt.trim()) return;
    addRoutine(routineTitle, routinePrompt, routineInterval);
    setRoutineTitle('');
    setRoutinePrompt('');
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-slate-50 dark:bg-[#070B13]">
      {/* Header + Tabs */}
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg nexus-accent-soft nexus-accent-border border flex items-center justify-center nexus-accent-text">
            <Bot size={17} />
          </div>
          <div>
            <div className="text-sm font-semibold font-display">NEXUS AI 24h</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Voz, comandos do sistema e rotinas automáticas
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`px-3 h-8 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'chat'
                ? 'nexus-accent-soft nexus-accent-text border nexus-accent-border'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10'
            }`}
          >
            Conversa & Voz
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('autopilot')}
            className={`px-3 h-8 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
              activeTab === 'autopilot'
                ? 'nexus-accent-soft nexus-accent-text border nexus-accent-border'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10'
            }`}
          >
            <Zap size={13} />
            Autopiloto 24h
          </button>
        </div>
      </div>

      {activeTab === 'chat' ? (
        <>
          <div className="px-4 py-1.5 border-b border-slate-200/70 dark:border-slate-800/70 bg-slate-100/70 dark:bg-[#090F1B] flex items-center justify-between gap-2 text-xs">
            <button
              type="button"
              onClick={() => setSpeakReplies((v) => !v)}
              className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-sky-400"
            >
              {speakReplies ? <Volume2 size={14} className="nexus-accent-text" /> : <VolumeX size={14} />}
              {speakReplies ? 'Resposta em voz: Ativada' : 'Resposta em voz: Desativada'}
            </button>

            <button
              type="button"
              onClick={() => {
                setMessages([
                  {
                    id: 'welcome-msg',
                    role: 'assistant',
                    text: 'Conversa limpa. Fale pelo microfone ou digite qualquer tarefa para o NEXUS AI.',
                    timestamp: Date.now(),
                  },
                ]);
                setErrorMsg(null);
              }}
              aria-label="Limpar histórico do chat"
              className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-200"
            >
              <Trash2 size={13} />
              Limpar
            </button>
          </div>

          <div className="flex-1 overflow-y-auto nexus-scroll p-4 space-y-4">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'nexus-accent-bg text-slate-950 font-medium'
                      : 'bg-white dark:bg-[#0E1626] border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {msg.text}

                  {msg.executedActions && msg.executedActions.length > 0 && (
                    <div className="mt-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/70 space-y-1">
                      {msg.executedActions.map((log, i) => (
                        <div
                          key={`${msg.id}-act-${i}`}
                          className="flex items-center gap-1.5 text-xs nexus-accent-text"
                        >
                          <CheckCircle2 size={13} className="shrink-0" />
                          <span>{log}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {msg.role === 'assistant' && msg.id !== 'welcome-msg' && (
                  <button
                    type="button"
                    onClick={() => handleSaveToNotepad(msg.text)}
                    className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 hover:text-sky-500 transition-colors"
                  >
                    <FilePlus2 size={12} />
                    Salvar no Bloco de Notas
                  </button>
                )}
              </div>
            ))}

            {messages.length === 1 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="p-3 rounded-xl text-left text-xs text-slate-700 dark:text-slate-300 bg-white dark:bg-[#0C1322] border border-slate-200 dark:border-slate-800 hover:border-sky-500/40 transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {(loading || transcribing || listening) && (
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 px-1">
                <Loader2 size={14} className="animate-spin nexus-accent-text" />
                <span>
                  {listening
                    ? interimText || 'Ouvindo pelo microfone...'
                    : transcribing
                    ? 'Transcrevendo comando de voz...'
                    : 'NEXUS AI está executando...'}
                </span>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="p-3 rounded-xl text-xs bg-red-500/15 border border-red-500/25 text-red-600 dark:text-red-300"
              >
                {errorMsg}
              </div>
            )}

            <div ref={endRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="p-3 border-t border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1220] flex items-center gap-2"
          >
            {!isOnline && (
              <span className="text-amber-500 shrink-0" title="Offline">
                <WifiOff size={16} />
              </span>
            )}
            <button
              type="button"
              onClick={() => void startListening()}
              disabled={loading || transcribing}
              aria-label={listening ? 'Parar gravação de voz' : 'Falar comando pelo microfone'}
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-all border ${
                listening
                  ? 'bg-red-500 text-white border-red-400 animate-pulse'
                  : 'bg-slate-100 dark:bg-[#060A13] border-slate-200 dark:border-slate-800 nexus-accent-text hover:bg-slate-200 dark:hover:bg-white/10'
              }`}
            >
              {listening ? <MicOff size={18} /> : <Mic size={18} />}
            </button>

            <label className="flex-1">
              <span className="sr-only">Mensagem ou comando para o NEXUS AI</span>
              <input
                type="text"
                value={listening && interimText ? interimText : input}
                onChange={(e) => setInput(e.target.value)}
                disabled={loading || listening}
                placeholder="Fale no microfone ou digite qualquer tarefa..."
                className="w-full h-11 px-4 rounded-xl text-sm bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-400"
              />
            </label>
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Enviar mensagem"
              className="h-11 px-4 rounded-xl inline-flex items-center justify-center gap-1.5 text-sm font-semibold nexus-accent-bg text-slate-950 disabled:opacity-45 shrink-0"
            >
              <Send size={15} />
              <span className="hidden sm:inline">Enviar</span>
            </button>
          </form>
        </>
      ) : (
        /* Autopiloto 24h Tab */
        <div className="flex-1 overflow-y-auto nexus-scroll p-4 sm:p-5 space-y-5">
          {/* Master Continuous Worker Card */}
          <div className="p-4 rounded-2xl bg-white dark:bg-[#0D1525] border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1 max-w-md">
              <div className="flex items-center gap-2">
                <Zap size={16} className="nexus-accent-text" />
                <h3 className="text-sm font-semibold">Assistente Contínuo 24h (Autopiloto)</h3>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Executa suas rotinas programadas automaticamente enquanto o NEXUS estiver aberto e retoma tarefas pendentes sempre que você voltar ao aplicativo.
              </p>
            </div>
            <button
              type="button"
              onClick={toggleAutopilot}
              aria-pressed={autopilotEnabled}
              className={`px-4 h-10 rounded-xl text-xs font-semibold transition-all ${
                autopilotEnabled
                  ? 'nexus-accent-bg text-slate-950'
                  : 'bg-slate-200 dark:bg-white/10 text-slate-700 dark:text-slate-300'
              }`}
            >
              {autopilotEnabled ? 'Autopiloto Ativo' : 'Ativar Autopiloto'}
            </button>
          </div>

          {/* Add Custom Routine Form */}
          <form
            onSubmit={handleAddRoutine}
            className="p-4 rounded-2xl bg-white dark:bg-[#0D1525] border border-slate-200 dark:border-slate-800 space-y-3"
          >
            <div className="text-xs font-semibold">Criar Nova Rotina Automática</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={routineTitle}
                onChange={(e) => setRoutineTitle(e.target.value)}
                placeholder="Nome da rotina (ex: Resumo de Vendas)"
                className="sm:col-span-2 h-9 px-3 rounded-xl text-xs bg-slate-100 dark:bg-[#060A13] border border-slate-300 dark:border-slate-700"
              />
              <select
                value={routineInterval}
                onChange={(e) => setRoutineInterval(Number(e.target.value))}
                aria-label="Frequência da rotina"
                className="h-9 px-2.5 rounded-xl text-xs bg-slate-100 dark:bg-[#060A13] border border-slate-300 dark:border-slate-700"
              >
                <option value={15}>A cada 15 minutos</option>
                <option value={60}>A cada 1 hora</option>
                <option value={360}>A cada 6 horas</option>
                <option value={1440}>Diariamente (24h)</option>
              </select>
            </div>
            <input
              type="text"
              value={routinePrompt}
              onChange={(e) => setRoutinePrompt(e.target.value)}
              placeholder="O que o assistente deve fazer? (ex: Crie uma planilha de metas ou adicione tarefas)"
              className="w-full h-9 px-3 rounded-xl text-xs bg-slate-100 dark:bg-[#060A13] border border-slate-300 dark:border-slate-700"
            />
            <button
              type="submit"
              disabled={!routineTitle.trim() || !routinePrompt.trim()}
              className="px-3.5 h-9 rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950 disabled:opacity-40 inline-flex items-center gap-1.5"
            >
              <Plus size={14} />
              Adicionar Rotina
            </button>
          </form>

          {/* Routine List */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold">Rotinas Configuradas ({routines.length})</div>
            {routines.map((r) => {
              const isRunning = runningRoutineId === r.id;
              return (
                <div
                  key={r.id}
                  className="p-3.5 rounded-2xl bg-white dark:bg-[#0D1525] border border-slate-200 dark:border-slate-800 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{r.title}</div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                        <Clock size={11} />
                        {formatRoutineInterval(r.intervalMinutes)}
                        {r.lastRunAt && (
                          <span>
                            · Última execução: {new Date(r.lastRunAt).toLocaleTimeString('pt-BR')}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={Boolean(runningRoutineId)}
                        onClick={() => void runRoutineNow(r.id)}
                        className="px-2.5 h-8 rounded-lg text-[11px] font-semibold nexus-accent-soft nexus-accent-text border nexus-accent-border inline-flex items-center gap-1 disabled:opacity-40"
                      >
                        {isRunning ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />}
                        Executar Agora
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleRoutine(r.id)}
                        className={`px-2.5 h-8 rounded-lg text-[11px] font-medium ${
                          r.enabled
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                            : 'bg-slate-100 dark:bg-white/10 text-slate-500'
                        }`}
                      >
                        {r.enabled ? 'Ativa' : 'Pausada'}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteRoutine(r.id)}
                        aria-label={`Excluir rotina ${r.title}`}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-400 hover:bg-red-500/10"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">{r.prompt}</p>
                  {r.lastSummary && (
                    <div className="text-[11px] nexus-accent-text pt-1 border-t border-slate-200 dark:border-slate-800">
                      Resultado recente: {r.lastSummary}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Activity Log */}
          <div className="space-y-2">
            <div className="text-xs font-semibold">Registro de Tarefas Executadas ({activityLogs.length})</div>
            {activityLogs.length === 0 ? (
              <div className="p-5 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-xs text-slate-500">
                Nenhuma tarefa automática ou de voz executada ainda nesta sessão.
              </div>
            ) : (
              activityLogs.slice(0, 8).map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-xl bg-white dark:bg-[#0D1525] border border-slate-200 dark:border-slate-800 space-y-1"
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-semibold uppercase nexus-accent-text">
                      {log.source === 'voice'
                        ? 'Microfone Rápido'
                        : log.source === 'autopilot'
                        ? 'Autopiloto 24h'
                        : 'Chat NEXUS'}
                    </span>
                    <span>{new Date(log.timestamp).toLocaleTimeString('pt-BR')}</span>
                  </div>
                  <div className="text-xs font-medium truncate">{log.prompt}</div>
                  {log.actions.length > 0 && (
                    <div className="text-[11px] text-emerald-400">{log.actions.join(' · ')}</div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
