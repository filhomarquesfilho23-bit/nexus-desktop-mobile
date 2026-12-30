import React, {useCallback, useState} from 'react';
import {
  Bot,
  CheckCircle2,
  Loader2,
  Mic,
  MicOff,
  Search,
  Send,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {useOS} from '../../context/OSContext';
import {speakAssistantText, useVoiceInput} from '../../hooks/useVoiceInput';

interface VoiceAssistantDockProps {
  onClose: () => void;
}

const QUICK_COMMANDS = [
  {label: 'Pesquisar dólar hoje', prompt: 'Pesquise a cotação do dólar hoje no Google'},
  {label: 'Planilha de gastos', prompt: 'Crie uma planilha Excel de controle de gastos mensais com fórmula de soma'},
  {label: 'Abrir Google Suite', prompt: 'Abra o Google Suite para mim'},
  {label: 'Nova tarefa amanhã', prompt: 'Adicione uma tarefa na Agenda: Revisar compromissos amanhã'},
];

export const VoiceAssistantDock: React.FC<VoiceAssistantDockProps> = ({onClose}) => {
  const {runAssistantCommand, openApp, autopilotEnabled} = useOS();
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [speakReply, setSpeakReply] = useState(true);
  const [lastReply, setLastReply] = useState<string | null>(null);
  const [lastActions, setLastActions] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const executePrompt = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean || busy) return;
      setBusy(true);
      setErrorMsg(null);
      setQuery('');
      try {
        const result = await runAssistantCommand(clean, 'voice');
        setLastReply(result.reply);
        setLastActions(result.executedLogs);
        if (speakReply) {
          void speakAssistantText(result.reply);
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Erro ao executar comando.');
      } finally {
        setBusy(false);
      }
    },
    [busy, runAssistantCommand, speakReply]
  );

  const {listening, transcribing, interimText, startListening} = useVoiceInput({
    onTranscript: (spoken) => {
      void executePrompt(spoken);
    },
    onError: (msg) => setErrorMsg(msg),
  });

  return (
    <div
      role="dialog"
      aria-label="Assistente de Voz e Comandos Rápidos NEXUS"
      data-testid="voice-assistant-dock"
      className="fixed bottom-16 right-2 left-2 sm:left-auto sm:right-3 sm:w-[390px] z-[125] rounded-2xl bg-white/97 dark:bg-[#0A111F]/97 backdrop-blur-2xl border border-slate-200 dark:border-sky-500/30 shadow-2xl p-4 text-slate-900 dark:text-slate-100 animate-nexus-window space-y-3.5"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl nexus-accent-soft nexus-accent-border border flex items-center justify-center nexus-accent-text shrink-0">
            <Bot size={16} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold truncate">NEXUS Voz Rápida</div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {autopilotEnabled ? 'Assistente 24h ativo' : 'Pronto para ouvir comandos'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setSpeakReply((v) => !v)}
            aria-label={speakReply ? 'Desativar resposta falada' : 'Ativar resposta falada'}
            title={speakReply ? 'Resposta em voz ativa' : 'Resposta silenciosa'}
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
              speakReply
                ? 'nexus-accent-soft nexus-accent-text'
                : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10'
            }`}
          >
            {speakReply ? <Volume2 size={15} /> : <VolumeX size={15} />}
          </button>
          <button
            type="button"
            onClick={() => {
              openApp('nexus-ai');
              onClose();
            }}
            className="px-2.5 h-8 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15"
          >
            Autopiloto 24h
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar microfone rápido"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* Big Tactile Microphone Button */}
      <div className="flex flex-col items-center py-2">
        <button
          type="button"
          onClick={() => void startListening()}
          disabled={busy || transcribing}
          aria-label={listening ? 'Parar microfone' : 'Falar comando rápido'}
          className={`w-16 h-16 rounded-full flex items-center justify-center transition-all shadow-lg ${
            listening
              ? 'bg-red-500 text-white ring-4 ring-red-500/30 animate-pulse scale-105'
              : 'nexus-accent-bg text-slate-950 hover:scale-105 active:scale-95'
          } disabled:opacity-50`}
        >
          {busy || transcribing ? (
            <Loader2 size={26} className="animate-spin" />
          ) : listening ? (
            <MicOff size={26} />
          ) : (
            <Mic size={26} />
          )}
        </button>

        <div className="mt-2 text-xs text-center text-slate-600 dark:text-slate-300 min-h-[18px]">
          {listening
            ? interimText || 'Ouvindo... fale sua pesquisa ou tarefa agora'
            : transcribing
            ? 'Transcrevendo sua voz...'
            : busy
            ? 'Executando no NEXUS...'
            : 'Toque no microfone para pesquisas e comandos rápidos'}
        </div>
      </div>

      {/* Quick Text Command / Search Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void executePrompt(query);
        }}
        className="flex items-center gap-1.5"
      >
        <div className="relative flex-1">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={busy}
            placeholder="Ou digite uma pesquisa ou comando rápido..."
            className="w-full h-10 pl-8 pr-3 rounded-xl text-xs bg-slate-100 dark:bg-[#060A13] border border-slate-300 dark:border-slate-700 focus:outline-none focus:border-sky-400"
          />
        </div>
        <button
          type="submit"
          disabled={busy || !query.trim()}
          aria-label="Executar comando rápido"
          className="w-10 h-10 rounded-xl nexus-accent-bg text-slate-950 flex items-center justify-center disabled:opacity-40 shrink-0"
        >
          <Send size={15} />
        </button>
      </form>

      {/* One-Tap Quick Actions */}
      <div className="grid grid-cols-2 gap-1.5">
        {QUICK_COMMANDS.map((cmd) => (
          <button
            key={cmd.label}
            type="button"
            disabled={busy}
            onClick={() => void executePrompt(cmd.prompt)}
            className="px-2.5 py-2 rounded-xl text-left text-[11px] font-medium bg-slate-100 dark:bg-white/[0.05] hover:bg-slate-200 dark:hover:bg-white/10 border border-slate-200/80 dark:border-slate-800 truncate transition-colors"
          >
            {cmd.label}
          </button>
        ))}
      </div>

      {/* Result / Error Output */}
      {errorMsg && (
        <div
          role="alert"
          className="p-2.5 rounded-xl text-xs bg-red-500/15 border border-red-500/30 text-red-400"
        >
          {errorMsg}
        </div>
      )}

      {lastReply && (
        <div className="p-3 rounded-xl bg-slate-100 dark:bg-[#070D19] border border-slate-200 dark:border-slate-800 space-y-1.5 max-h-36 overflow-y-auto nexus-scroll">
          <p className="text-xs leading-relaxed text-slate-800 dark:text-slate-200">{lastReply}</p>
          {lastActions.length > 0 && (
            <div className="pt-1 border-t border-slate-200 dark:border-slate-800 space-y-1">
              {lastActions.map((act, i) => (
                <div key={i} className="flex items-center gap-1.5 text-[11px] nexus-accent-text">
                  <CheckCircle2 size={12} className="shrink-0" />
                  <span>{act}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
