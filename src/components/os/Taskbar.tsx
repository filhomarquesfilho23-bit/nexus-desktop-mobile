import React, {useEffect, useState} from 'react';
import {
  Keyboard,
  LayoutGrid,
  Mic,
  Search,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import {useOS} from '../../context/OSContext';
import {useOnlineStatus} from '../../hooks/usePWAInstall';
import {AppIcon} from './AppIcon';
import {CalendarPopover} from './CalendarPopover';
import {ControlCenter} from './ControlCenter';
import {LaptopKeyboard} from './LaptopKeyboard';
import {PWAInstallButton} from './PWAInstallButton';
import {VoiceAssistantDock} from './VoiceAssistantDock';

interface TaskbarProps {
  startOpen: boolean;
  onToggleStart: () => void;
  onCloseStart: () => void;
  searchOpen: boolean;
  onOpenSearch: () => void;
  keyboardOpen: boolean;
  onToggleKeyboard: () => void;
  onCloseKeyboard: () => void;
}

export const Taskbar: React.FC<TaskbarProps> = ({
  startOpen,
  onToggleStart,
  onCloseStart,
  searchOpen,
  onOpenSearch,
  keyboardOpen,
  onToggleKeyboard,
  onCloseKeyboard,
}) => {
  const {windows, focusedWindowId, focusWin, minimizeWin, settings, updateSettings} = useOS();
  const isOnline = useOnlineStatus();
  const [now, setNow] = useState(() => new Date());
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [controlOpen, setControlOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const timeText = now.toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'});
  const dateText = now.toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit'});

  const handleWindowTabClick = (winId: string, isMinimized: boolean) => {
    onCloseStart();
    setCalendarOpen(false);
    setControlOpen(false);
    setVoiceOpen(false);
    if (!isMinimized && focusedWindowId === winId) {
      minimizeWin(winId);
    } else {
      focusWin(winId);
    }
  };

  return (
    <>
      {calendarOpen && <CalendarPopover now={now} onClose={() => setCalendarOpen(false)} />}
      {controlOpen && <ControlCenter onClose={() => setControlOpen(false)} />}
      {voiceOpen && <VoiceAssistantDock onClose={() => setVoiceOpen(false)} />}
      {keyboardOpen && (
        <LaptopKeyboard
          onClose={onCloseKeyboard}
          onToggleStart={onToggleStart}
          onOpenSearch={() => {
            onCloseKeyboard();
            onOpenSearch();
          }}
          onOpenVoice={() => {
            onCloseKeyboard();
            setVoiceOpen(true);
          }}
        />
      )}

      <nav
        aria-label="Barra de tarefas"
        className="fixed bottom-0 left-0 right-0 z-[110] h-14 px-2 sm:px-3 flex items-center justify-between gap-2 bg-white/92 dark:bg-[#070B14]/94 backdrop-blur-2xl border-t border-slate-200/90 dark:border-slate-800 text-slate-900 dark:text-slate-100"
      >
        {/* Start Button */}
        <button
          type="button"
          onClick={() => {
            setCalendarOpen(false);
            setControlOpen(false);
            setVoiceOpen(false);
            onToggleStart();
          }}
          aria-expanded={startOpen}
          aria-label="Abrir Menu Iniciar"
          className={`h-11 px-3 sm:px-3.5 rounded-xl flex items-center gap-2 font-display text-sm font-semibold transition-all whitespace-nowrap shrink-0 nexus-accent-ring ${
            startOpen
              ? 'nexus-accent-bg text-slate-950 shadow-sm'
              : 'bg-slate-100 dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-[#162238] border border-slate-200 dark:border-slate-700/80'
          }`}
        >
          <LayoutGrid size={17} />
          <span className="hidden sm:inline">Iniciar</span>
        </button>

        {/* Open Windows Switcher */}
        <div
          aria-label="Aplicativos abertos"
          className="flex-1 flex items-center gap-1.5 overflow-x-auto nexus-scroll py-1 min-w-0"
        >
          {windows.map((win) => {
            const active = !win.minimized && focusedWindowId === win.id;
            return (
              <button
                key={win.id}
                type="button"
                onClick={() => handleWindowTabClick(win.id, win.minimized)}
                aria-label={`Alternar para ${win.title}`}
                className={`h-10 px-2.5 sm:px-3 rounded-xl flex items-center gap-2 text-xs font-medium transition-all whitespace-nowrap shrink-0 max-w-[168px] border ${
                  active
                    ? 'nexus-accent-soft nexus-accent-border text-slate-950 dark:text-slate-50'
                    : win.minimized
                    ? 'bg-transparent border-transparent text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-white/5'
                    : 'bg-slate-100/80 dark:bg-white/[0.05] border-slate-200/70 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/10'
                }`}
              >
                <AppIcon appId={win.appId} size="xs" />
                <span className="truncate hidden sm:inline">{win.title}</span>
              </button>
            );
          })}
        </div>

        {/* System Tray */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <PWAInstallButton compact />

          {/* Global Search Button (Ctrl+K) */}
          <button
            type="button"
            onClick={() => {
              onCloseStart();
              setCalendarOpen(false);
              setControlOpen(false);
              setVoiceOpen(false);
              onCloseKeyboard();
              onOpenSearch();
            }}
            aria-expanded={searchOpen}
            aria-label="Abrir busca global"
            title="Busca global (Ctrl+K)"
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
              searchOpen
                ? 'nexus-accent-bg text-slate-950'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/10'
            }`}
          >
            <Search size={16} />
          </button>

          {/* Notebook Virtual Keyboard Toggle */}
          <button
            type="button"
            onClick={() => {
              onCloseStart();
              setCalendarOpen(false);
              setControlOpen(false);
              setVoiceOpen(false);
              onToggleKeyboard();
            }}
            aria-expanded={keyboardOpen}
            aria-label="Alternar teclado de notebook"
            title="Teclado de notebook virtual (ABNT2)"
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
              keyboardOpen
                ? 'nexus-accent-bg text-slate-950'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/10'
            }`}
          >
            <Keyboard size={16} />
          </button>

          {/* Always-Ready Quick Microphone Button */}
          <button
            type="button"
            onClick={() => {
              onCloseStart();
              setCalendarOpen(false);
              setControlOpen(false);
              onCloseKeyboard();
              setVoiceOpen((prev) => !prev);
            }}
            aria-expanded={voiceOpen}
            aria-label="Microfone rápido do Assistente NEXUS"
            title="Microfone para pesquisas e comandos rápidos"
            className={`h-10 px-2.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold transition-all border ${
              voiceOpen
                ? 'nexus-accent-bg text-slate-950 border-transparent shadow-sm'
                : 'nexus-accent-soft nexus-accent-text nexus-accent-border hover:opacity-90'
            }`}
          >
            <Mic size={16} />
            <span className="hidden md:inline">Voz IA</span>
          </button>

          <span
            title={isOnline ? 'Conectado à rede' : 'Sem conexão com a internet'}
            aria-label={isOnline ? 'Conectado à internet' : 'Sem conexão com a internet'}
            className={`w-9 h-9 rounded-lg hidden sm:flex items-center justify-center ${
              isOnline
                ? 'text-slate-600 dark:text-slate-300'
                : 'text-amber-500 bg-amber-500/10'
            }`}
          >
            {isOnline ? <Wifi size={16} /> : <WifiOff size={16} />}
          </span>

          <button
            type="button"
            onClick={() => updateSettings({soundEnabled: !settings.soundEnabled})}
            aria-label={settings.soundEnabled ? 'Silenciar sons do sistema' : 'Ativar sons do sistema'}
            title={settings.soundEnabled ? 'Som ativado' : 'Som silenciado'}
            className="w-9 h-9 rounded-lg hidden sm:flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors"
          >
            {settings.soundEnabled ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>

          <button
            type="button"
            onClick={() => {
              onCloseStart();
              setCalendarOpen(false);
              setVoiceOpen(false);
              setControlOpen((prev) => !prev);
            }}
            aria-expanded={controlOpen}
            aria-label="Abrir Central de Controle"
            title="Central de Controle"
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
              controlOpen
                ? 'nexus-accent-bg text-slate-950'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/10'
            }`}
          >
            <SlidersHorizontal size={16} />
          </button>

          <button
            type="button"
            onClick={() => {
              onCloseStart();
              setControlOpen(false);
              setVoiceOpen(false);
              setCalendarOpen((prev) => !prev);
            }}
            aria-expanded={calendarOpen}
            aria-label="Abrir relógio e calendário"
            className="h-11 px-2.5 rounded-xl flex flex-col items-end justify-center leading-tight hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors font-mono tabular-nums"
          >
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              {timeText}
            </span>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">{dateText}</span>
          </button>
        </div>
      </nav>
    </>
  );
};
