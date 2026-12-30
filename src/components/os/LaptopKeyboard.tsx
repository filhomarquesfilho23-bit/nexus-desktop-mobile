import React, {useEffect, useRef, useState} from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  ClipboardList,
  CornerDownLeft,
  Delete,
  Lock,
  Maximize2,
  Mic,
  Search,
  Sun,
  VolumeX,
  X,
} from 'lucide-react';
import {useOS} from '../../context/OSContext';
import {playSystemSound} from '../../utils/sound';

interface LaptopKeyboardProps {
  onClose: () => void;
  onToggleStart: () => void;
  onOpenSearch: () => void;
  onOpenVoice: () => void;
}

interface KeyDef {
  label: string;
  shiftLabel?: string;
  value?: string;
  shiftValue?: string;
  code: string;
  widthClass?: string;
  kind?: 'char' | 'special' | 'accent' | 'space';
}

const NUMBER_ROW: KeyDef[] = [
  {label: "'", shiftLabel: '"', value: "'", shiftValue: '"', code: 'Quote'},
  {label: '1', shiftLabel: '!', value: '1', shiftValue: '!', code: '1'},
  {label: '2', shiftLabel: '@', value: '2', shiftValue: '@', code: '2'},
  {label: '3', shiftLabel: '#', value: '3', shiftValue: '#', code: '3'},
  {label: '4', shiftLabel: '$', value: '4', shiftValue: '$', code: '4'},
  {label: '5', shiftLabel: '%', value: '5', shiftValue: '%', code: '5'},
  {label: '6', shiftLabel: '¨', value: '6', shiftValue: '¨', code: '6'},
  {label: '7', shiftLabel: '&', value: '7', shiftValue: '&', code: '7'},
  {label: '8', shiftLabel: '*', value: '8', shiftValue: '*', code: '8'},
  {label: '9', shiftLabel: '(', value: '9', shiftValue: '(', code: '9'},
  {label: '0', shiftLabel: ')', value: '0', shiftValue: ')', code: '0'},
  {label: '-', shiftLabel: '_', value: '-', shiftValue: '_', code: '-'},
  {label: '=', shiftLabel: '+', value: '=', shiftValue: '+', code: '='},
];

const ROW_QWERTY: KeyDef[] = [
  {label: 'Q', value: 'q', code: 'q'},
  {label: 'W', value: 'w', code: 'w'},
  {label: 'E', value: 'e', code: 'e'},
  {label: 'R', value: 'r', code: 'r'},
  {label: 'T', value: 't', code: 't'},
  {label: 'Y', value: 'y', code: 'y'},
  {label: 'U', value: 'u', code: 'u'},
  {label: 'I', value: 'i', code: 'i'},
  {label: 'O', value: 'o', code: 'o'},
  {label: 'P', value: 'p', code: 'p'},
  {label: '´', shiftLabel: '`', value: '´', shiftValue: '`', code: 'acute'},
  {label: '[', shiftLabel: '{', value: '[', shiftValue: '{', code: '['},
];

const ROW_ASDF: KeyDef[] = [
  {label: 'A', value: 'a', code: 'a'},
  {label: 'S', value: 's', code: 's'},
  {label: 'D', value: 'd', code: 'd'},
  {label: 'F', value: 'f', code: 'f'},
  {label: 'G', value: 'g', code: 'g'},
  {label: 'H', value: 'h', code: 'h'},
  {label: 'J', value: 'j', code: 'j'},
  {label: 'K', value: 'k', code: 'k'},
  {label: 'L', value: 'l', code: 'l'},
  {label: 'Ç', value: 'ç', code: 'ç'},
  {label: '~', shiftLabel: '^', value: '~', shiftValue: '^', code: 'tilde'},
  {label: ']', shiftLabel: '}', value: ']', shiftValue: '}', code: ']'},
];

const ROW_ZXCV: KeyDef[] = [
  {label: 'Z', value: 'z', code: 'z'},
  {label: 'X', value: 'x', code: 'x'},
  {label: 'C', value: 'c', code: 'c'},
  {label: 'V', value: 'v', code: 'v'},
  {label: 'B', value: 'b', code: 'b'},
  {label: 'N', value: 'n', code: 'n'},
  {label: 'M', value: 'm', code: 'm'},
  {label: ',', shiftLabel: '<', value: ',', shiftValue: '<', code: ','},
  {label: '.', shiftLabel: '>', value: '.', shiftValue: '>', code: '.'},
  {label: ';', shiftLabel: ':', value: ';', shiftValue: ':', code: ';'},
  {label: '/', shiftLabel: '?', value: '/', shiftValue: '?', code: '/'},
];

function isEditableElement(el: Element | null): el is HTMLInputElement | HTMLTextAreaElement {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled;
  if (el instanceof HTMLInputElement) {
    const blocked = new Set(['checkbox', 'radio', 'file', 'button', 'submit', 'range', 'color']);
    return !blocked.has(el.type) && !el.readOnly && !el.disabled;
  }
  return false;
}

function setNativeValue(el: HTMLInputElement | HTMLTextAreaElement, nextValue: string) {
  const proto =
    el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) setter.call(el, nextValue);
  else el.value = nextValue;
  el.dispatchEvent(new Event('input', {bubbles: true}));
  el.dispatchEvent(new Event('change', {bubbles: true}));
}

export const LaptopKeyboard: React.FC<LaptopKeyboardProps> = ({
  onClose,
  onToggleStart,
  onOpenSearch,
  onOpenVoice,
}) => {
  const {settings, updateSettings, openApp, lockScreen, showToast} = useOS();
  const [caps, setCaps] = useState(false);
  const [shift, setShift] = useState(false);
  const [ctrl, setCtrl] = useState(false);
  const [alt, setAlt] = useState(false);
  const capsRef = useRef(false);
  const shiftRef = useRef(false);
  const ctrlRef = useRef(false);
  const [lastKeyLabel, setLastKeyLabel] = useState<string>('');
  const lastTargetRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  const toggleCaps = () => {
    const next = !capsRef.current;
    capsRef.current = next;
    setCaps(next);
  };

  const toggleShift = () => {
    const next = !shiftRef.current;
    shiftRef.current = next;
    setShift(next);
  };

  const setShiftSync = (next: boolean) => {
    shiftRef.current = next;
    setShift(next);
  };

  const toggleCtrl = () => {
    const next = !ctrlRef.current;
    ctrlRef.current = next;
    setCtrl(next);
  };

  const setCtrlSync = (next: boolean) => {
    ctrlRef.current = next;
    setCtrl(next);
  };

  // Remember the last editable input outside the keyboard
  useEffect(() => {
    const trackFocus = (e: FocusEvent) => {
      const target = e.target as Element | null;
      if (target && !target.closest('[data-testid="laptop-keyboard"]')) {
        if (isEditableElement(target)) {
          lastTargetRef.current = target;
        }
      }
    };
    if (isEditableElement(document.activeElement)) {
      lastTargetRef.current = document.activeElement;
    }
    document.addEventListener('focusin', trackFocus);
    return () => document.removeEventListener('focusin', trackFocus);
  }, []);

  const getTarget = (): HTMLInputElement | HTMLTextAreaElement | null => {
    if (
      document.activeElement &&
      !document.activeElement.closest('[data-testid="laptop-keyboard"]') &&
      isEditableElement(document.activeElement)
    ) {
      lastTargetRef.current = document.activeElement;
      return document.activeElement;
    }
    if (lastTargetRef.current && document.body.contains(lastTargetRef.current)) {
      return lastTargetRef.current;
    }
    return null;
  };

  const feedback = (label: string) => {
    setLastKeyLabel(label);
    playSystemSound('click', settings.soundEnabled);
    window.setTimeout(() => {
      setLastKeyLabel((cur) => (cur === label ? '' : cur));
    }, 180);
  };

  const insertText = (text: string) => {
    const target = getTarget();
    if (!target) {
      showToast('Toque em um campo de texto (Notas, Word, Busca...) para digitar.', 'info');
      return;
    }
    target.focus();
    const start = target.selectionStart ?? target.value.length;
    const end = target.selectionEnd ?? target.value.length;
    const next = target.value.slice(0, start) + text + target.value.slice(end);
    setNativeValue(target, next);
    const nextCaret = start + text.length;
    try {
      target.setSelectionRange(nextCaret, nextCaret);
    } catch {
      // Some input types (e.g. number) do not support selectionRange
    }
  };

  const handleBackspace = () => {
    feedback('⌫');
    const target = getTarget();
    if (!target) return;
    target.focus();
    const start = target.selectionStart ?? target.value.length;
    const end = target.selectionEnd ?? target.value.length;
    if (start === 0 && end === 0) return;
    const cutStart = start === end ? Math.max(0, start - 1) : start;
    const next = target.value.slice(0, cutStart) + target.value.slice(end);
    setNativeValue(target, next);
    try {
      target.setSelectionRange(cutStart, cutStart);
    } catch {
      // ignore
    }
  };

  const handleEnter = () => {
    feedback('Enter');
    const target = getTarget();
    if (!target) return;
    if (target instanceof HTMLTextAreaElement) {
      insertText('\n');
    } else {
      target.focus();
      target.dispatchEvent(
        new KeyboardEvent('keydown', {key: 'Enter', code: 'Enter', bubbles: true})
      );
      target.form?.requestSubmit();
    }
  };

  const handleArrow = (dir: 'left' | 'right' | 'up' | 'down') => {
    feedback(dir);
    const target = getTarget();
    if (!target) return;
    target.focus();
    try {
      const pos = target.selectionStart ?? target.value.length;
      if (dir === 'left') target.setSelectionRange(Math.max(0, pos - 1), Math.max(0, pos - 1));
      if (dir === 'right')
        target.setSelectionRange(
          Math.min(target.value.length, pos + 1),
          Math.min(target.value.length, pos + 1)
        );
    } catch {
      // ignore
    }
    target.dispatchEvent(
      new KeyboardEvent('keydown', {
        key:
          dir === 'left'
            ? 'ArrowLeft'
            : dir === 'right'
            ? 'ArrowRight'
            : dir === 'up'
            ? 'ArrowUp'
            : 'ArrowDown',
        bubbles: true,
      })
    );
  };

  const handleCharKey = (key: KeyDef) => {
    const lower = key.value ?? key.label.toLowerCase();

    if (ctrlRef.current) {
      setCtrlSync(false);
      feedback(`Ctrl+${key.label}`);
      if (lower === 'k') {
        onOpenSearch();
        return;
      }
      if (lower === 'v') {
        openApp('clipboard');
        return;
      }
      if (lower === 'a') {
        const target = getTarget();
        target?.focus();
        target?.select();
        return;
      }
      if (lower === 'c') {
        const sel = window.getSelection()?.toString() || '';
        if (sel && navigator.clipboard?.writeText) {
          void navigator.clipboard.writeText(sel);
          showToast('Texto copiado.', 'success');
        }
        return;
      }
      return;
    }

    const isLetter = /^[a-zç]$/i.test(lower);
    let out = lower;
    if (isLetter) {
      const upper = shiftRef.current ? !capsRef.current : capsRef.current;
      out = upper ? lower.toUpperCase() : lower;
    } else if (shiftRef.current && key.shiftValue) {
      out = key.shiftValue;
    }

    feedback(out);
    insertText(out);
    if (shiftRef.current) setShiftSync(false);
    if (alt) setAlt(false);
  };

  const toggleFullscreen = () => {
    feedback('F11');
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };

  const keyBase =
    'h-8 sm:h-9 rounded-lg border border-slate-700/85 bg-gradient-to-b from-[#172033] to-[#0D1422] hover:from-[#1E2B44] hover:to-[#111B2E] active:translate-y-[1px] active:border-sky-400/70 text-slate-100 shadow-[0_2px_0_rgba(0,0,0,0.65)] transition-all flex items-center justify-center select-none';

  return (
    <div
      role="region"
      aria-label="Teclado de Notebook Virtual NEXUS"
      data-testid="laptop-keyboard"
      onMouseDown={(e) => {
        // Prevent virtual keyboard button presses from stealing focus from active inputs
        e.preventDefault();
      }}
      className="fixed bottom-14 left-0 right-0 z-[130] bg-[#070B13]/96 backdrop-blur-2xl border-t border-sky-500/35 shadow-[0_-18px_48px_rgba(0,0,0,0.75)] px-1.5 sm:px-3 pt-2 pb-2.5 select-none"
    >
      <div className="max-w-5xl mx-auto">
        {/* Top Aluminum Bezel Bar */}
        <div className="flex items-center justify-between gap-2 px-1 pb-1.5 text-[11px] text-slate-400">
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full nexus-accent-bg shadow-[0_0_8px_var(--nexus-accent)]" />
            <span className="font-mono font-semibold text-slate-200 tracking-wide">
              NEXUS NOTEBOOK KEYBOARD · ABNT2
            </span>
            {caps && (
              <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 font-mono text-[10px]">
                CAPS
              </span>
            )}
            {lastKeyLabel && (
              <span className="px-1.5 py-0.5 rounded bg-white/10 text-white font-mono text-[10px]">
                {lastKeyLabel}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar teclado de notebook"
            className="inline-flex items-center gap-1 px-2 h-6 rounded-md bg-white/10 hover:bg-white/20 text-slate-200 text-[11px]"
          >
            <X size={13} />
            <span className="hidden sm:inline">Fechar</span>
          </button>
        </div>

        <div className="overflow-x-auto nexus-scroll pb-0.5">
          <div className="min-w-[660px] flex flex-col gap-1 sm:gap-1.5">
            {/* Function Row: Esc + F1..F12 */}
            <div className="grid grid-cols-13 gap-1">
              <button
                type="button"
                onClick={onClose}
                className={`${keyBase} h-7 text-[10px] font-mono text-slate-300`}
              >
                Esc
              </button>
              <button
                type="button"
                title="Brilho -"
                onClick={() => updateSettings({brightness: Math.max(55, settings.brightness - 10)})}
                className={`${keyBase} h-7 text-[10px] font-mono gap-1`}
              >
                <Sun size={10} />
                F1
              </button>
              <button
                type="button"
                title="Brilho +"
                onClick={() => updateSettings({brightness: Math.min(115, settings.brightness + 10)})}
                className={`${keyBase} h-7 text-[10px] font-mono gap-1`}
              >
                <Sun size={12} />
                F2
              </button>
              <button
                type="button"
                title="Busca Global (Ctrl+K)"
                onClick={onOpenSearch}
                className={`${keyBase} h-7 text-[10px] font-mono gap-1`}
              >
                <Search size={10} />
                F3
              </button>
              <button
                type="button"
                title="Microfone IA"
                onClick={onOpenVoice}
                className={`${keyBase} h-7 text-[10px] font-mono gap-1`}
              >
                <Mic size={10} />
                F4
              </button>
              <button
                type="button"
                title="Silenciar / Som"
                onClick={() => updateSettings({soundEnabled: !settings.soundEnabled})}
                className={`${keyBase} h-7 text-[10px] font-mono gap-1`}
              >
                <VolumeX size={10} />
                F5
              </button>
              <button
                type="button"
                title="Área de Transferência"
                onClick={() => openApp('clipboard')}
                className={`${keyBase} h-7 text-[10px] font-mono gap-1`}
              >
                <ClipboardList size={10} />
                F6
              </button>
              <button
                type="button"
                title="Captura de Tela"
                onClick={() => openApp('screenshot')}
                className={`${keyBase} h-7 text-[10px] font-mono gap-1`}
              >
                <Camera size={10} />
                F7
              </button>
              <button
                type="button"
                title="Gerenciador de Tarefas"
                onClick={() => openApp('task-manager')}
                className={`${keyBase} h-7 text-[10px] font-mono`}
              >
                F8
              </button>
              <button
                type="button"
                title="Calculadora Científica"
                onClick={() => openApp('calculator')}
                className={`${keyBase} h-7 text-[10px] font-mono`}
              >
                F9
              </button>
              <button
                type="button"
                title="Terminal NEXUS"
                onClick={() => openApp('terminal')}
                className={`${keyBase} h-7 text-[10px] font-mono`}
              >
                F10
              </button>
              <button
                type="button"
                title="Tela Cheia"
                onClick={toggleFullscreen}
                className={`${keyBase} h-7 text-[10px] font-mono gap-1`}
              >
                <Maximize2 size={10} />
                F11
              </button>
              <button
                type="button"
                title="Bloquear Tela"
                onClick={lockScreen}
                className={`${keyBase} h-7 text-[10px] font-mono gap-1`}
              >
                <Lock size={10} />
                F12
              </button>
            </div>

            {/* Number Row */}
            <div className="flex gap-1">
              {NUMBER_ROW.map((k) => (
                <button
                  key={k.code}
                  type="button"
                  onClick={() => handleCharKey(k)}
                  className={`${keyBase} flex-1 flex-col leading-none text-xs font-mono`}
                >
                  {k.shiftLabel && (
                    <span className="text-[9px] text-slate-400">{k.shiftLabel}</span>
                  )}
                  <span>{k.label}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={handleBackspace}
                aria-label="Apagar caractere"
                className={`${keyBase} w-20 text-[11px] font-mono gap-1`}
              >
                <Delete size={14} />
                <span>Bksp</span>
              </button>
            </div>

            {/* QWERTY Row */}
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => {
                  feedback('Tab');
                  insertText('  ');
                }}
                className={`${keyBase} w-14 text-[11px] font-mono text-slate-300`}
              >
                Tab
              </button>
              {ROW_QWERTY.map((k) => (
                <button
                  key={k.code}
                  type="button"
                  onClick={() => handleCharKey(k)}
                  className={`${keyBase} flex-1 text-xs font-mono`}
                >
                  {shift && k.shiftLabel ? k.shiftLabel : k.label}
                </button>
              ))}
            </div>

            {/* ASDF Row */}
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => {
                  feedback('Caps');
                  toggleCaps();
                }}
                className={`${keyBase} w-16 text-[11px] font-mono ${
                  caps ? 'border-sky-400 text-sky-300 nexus-accent-soft' : 'text-slate-300'
                }`}
              >
                Caps
              </button>
              {ROW_ASDF.map((k) => (
                <button
                  key={k.code}
                  type="button"
                  onClick={() => handleCharKey(k)}
                  className={`${keyBase} flex-1 text-xs font-mono`}
                >
                  {shift && k.shiftLabel ? k.shiftLabel : k.label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleEnter}
                aria-label="Enter"
                className={`${keyBase} w-20 nexus-accent-border text-sky-300 text-[11px] font-mono gap-1`}
              >
                <CornerDownLeft size={13} />
                <span>Enter</span>
              </button>
            </div>

            {/* ZXCV Row */}
            <div className="flex gap-1">
              <button
                type="button"
                onClick={toggleShift}
                className={`${keyBase} w-20 text-[11px] font-mono ${
                  shift ? 'border-sky-400 text-sky-300 nexus-accent-soft' : 'text-slate-300'
                }`}
              >
                Shift
              </button>
              {ROW_ZXCV.map((k) => (
                <button
                  key={k.code}
                  type="button"
                  onClick={() => handleCharKey(k)}
                  className={`${keyBase} flex-1 text-xs font-mono`}
                >
                  {shift && k.shiftLabel ? k.shiftLabel : k.label}
                </button>
              ))}
              <button
                type="button"
                onClick={toggleShift}
                className={`${keyBase} w-20 text-[11px] font-mono ${
                  shift ? 'border-sky-400 text-sky-300 nexus-accent-soft' : 'text-slate-300'
                }`}
              >
                Shift
              </button>
            </div>

            {/* Bottom Space + Modifiers + Arrow Cluster */}
            <div className="flex gap-1">
              <button
                type="button"
                onClick={toggleCtrl}
                className={`${keyBase} w-14 text-[11px] font-mono ${
                  ctrl ? 'border-sky-400 text-sky-300 nexus-accent-soft' : 'text-slate-300'
                }`}
              >
                Ctrl
              </button>
              <button
                type="button"
                onClick={onToggleStart}
                aria-label="Tecla Iniciar"
                className={`${keyBase} w-12 text-[11px] font-mono text-sky-400`}
              >
                Win
              </button>
              <button
                type="button"
                onClick={() => setAlt((v) => !v)}
                className={`${keyBase} w-12 text-[11px] font-mono ${
                  alt ? 'border-sky-400 text-sky-300 nexus-accent-soft' : 'text-slate-300'
                }`}
              >
                Alt
              </button>
              <button
                type="button"
                onClick={() => {
                  feedback('Espaço');
                  insertText(' ');
                }}
                aria-label="Barra de espaço"
                className={`${keyBase} flex-1 text-[11px] font-mono text-slate-400`}
              >
                Espaço
              </button>
              <button
                type="button"
                onClick={() => openApp('clipboard')}
                title="Abrir histórico de copiar/colar"
                className={`${keyBase} w-14 text-[10px] font-mono text-slate-300`}
              >
                Colar
              </button>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => handleArrow('left')}
                  aria-label="Seta esquerda"
                  className={`${keyBase} w-9`}
                >
                  <ArrowLeft size={13} />
                </button>
                <div className="flex flex-col gap-0.5">
                  <button
                    type="button"
                    onClick={() => handleArrow('up')}
                    aria-label="Seta cima"
                    className={`${keyBase} !h-[17px] w-9`}
                  >
                    <ArrowUp size={10} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleArrow('down')}
                    aria-label="Seta baixo"
                    className={`${keyBase} !h-[17px] w-9`}
                  >
                    <ArrowDown size={10} />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => handleArrow('right')}
                  aria-label="Seta direita"
                  className={`${keyBase} w-9`}
                >
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
