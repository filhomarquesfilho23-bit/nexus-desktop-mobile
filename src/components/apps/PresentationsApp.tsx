import React, {useEffect, useState} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Play,
  Plus,
  Presentation,
  Trash2,
  X,
} from 'lucide-react';

interface SlideItem {
  id: string;
  title: string;
  subtitle: string;
  body: string;
  theme: 'obsidian' | 'arctic' | 'orbital';
}

const SLIDES_STORAGE_KEY = 'nexus_slides_deck_v1';

const DEFAULT_SLIDES: SlideItem[] = [
  {
    id: 'slide-1',
    title: 'NEXUS DESKTOP MOBILE',
    subtitle: 'Produtividade completa de computador no celular e tablet',
    body: '• Planilhas estilo Excel com fórmulas e .XLSX\n• Google Workspace integrado em tempo real\n• Editor de texto, slides, terminal e assistente IA',
    theme: 'obsidian',
  },
  {
    id: 'slide-2',
    title: 'Fluxo de Trabalho Multitarefa',
    subtitle: 'Janelas independentes com tela dividida',
    body: '• Abra planilhas lado a lado com o navegador\n• Salve arquivos localmente ou sincronize na nuvem\n• Atalhos de teclado e comandos de voz ou texto',
    theme: 'orbital',
  },
];

const THEME_CLASSES: Record<SlideItem['theme'], string> = {
  obsidian: 'bg-gradient-to-br from-[#060B17] via-[#0B172B] to-[#04070F] text-white border-sky-500/30',
  arctic: 'bg-gradient-to-br from-white via-slate-50 to-sky-50 text-slate-900 border-slate-300',
  orbital: 'bg-gradient-to-br from-[#0B1120] via-[#131C3A] to-[#071826] text-sky-50 border-cyan-400/30',
};

export const PresentationsApp: React.FC = () => {
  const [slides, setSlides] = useState<SlideItem[]>(() => {
    try {
      const raw = localStorage.getItem(SLIDES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SlideItem[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // fallback
    }
    return DEFAULT_SLIDES;
  });
  const [activeIndex, setActiveIndex] = useState(0);
  const [presenting, setPresenting] = useState(false);

  const persist = (next: SlideItem[]) => {
    setSlides(next);
    try {
      localStorage.setItem(SLIDES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const current = slides[activeIndex] ?? slides[0];

  useEffect(() => {
    if (!presenting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPresenting(false);
      else if (e.key === 'ArrowRight' || e.key === ' ') {
        setActiveIndex((i) => Math.min(slides.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setActiveIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [presenting, slides.length]);

  const updateCurrent = (patch: Partial<SlideItem>) => {
    persist(slides.map((s, idx) => (idx === activeIndex ? {...s, ...patch} : s)));
  };

  const addSlide = () => {
    const item: SlideItem = {
      id: `slide-${Date.now()}`,
      title: `Novo Slide ${slides.length + 1}`,
      subtitle: 'Subtítulo da seção',
      body: '• Ponto principal 1\n• Ponto principal 2',
      theme: current.theme,
    };
    const next = [...slides, item];
    persist(next);
    setActiveIndex(next.length - 1);
  };

  const duplicateSlide = () => {
    const copy: SlideItem = {...current, id: `slide-${Date.now()}`};
    const next = [...slides.slice(0, activeIndex + 1), copy, ...slides.slice(activeIndex + 1)];
    persist(next);
    setActiveIndex(activeIndex + 1);
  };

  const deleteSlide = () => {
    if (slides.length <= 1) return;
    const next = slides.filter((_, idx) => idx !== activeIndex);
    persist(next);
    setActiveIndex(Math.max(0, activeIndex - 1));
  };

  return (
    <div className="relative h-full flex flex-col bg-slate-100 dark:bg-[#070B13] text-slate-900 dark:text-slate-100">
      {/* Toolbar */}
      <div className="px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Presentation size={17} className="text-amber-400" />
          <span className="text-xs font-semibold">NEXUS Slides ({slides.length})</span>
          <button
            type="button"
            onClick={addSlide}
            className="px-2.5 h-8 rounded-lg text-xs font-medium bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 inline-flex items-center gap-1"
          >
            <Plus size={13} />
            Novo Slide
          </button>
          <button
            type="button"
            onClick={duplicateSlide}
            aria-label="Duplicar slide atual"
            className="w-8 h-8 rounded-lg flex items-center justify-center bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15"
          >
            <Copy size={13} />
          </button>
          <button
            type="button"
            disabled={slides.length <= 1}
            onClick={deleteSlide}
            aria-label="Excluir slide atual"
            className="w-8 h-8 rounded-lg flex items-center justify-center bg-slate-100 dark:bg-white/10 hover:text-red-400 disabled:opacity-40"
          >
            <Trash2 size={13} />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={current.theme}
            onChange={(e) => updateCurrent({theme: e.target.value as SlideItem['theme']})}
            aria-label="Tema do slide"
            className="h-8 px-2.5 rounded-lg text-xs bg-slate-100 dark:bg-[#060A13] border border-slate-300 dark:border-slate-700"
          >
            <option value="obsidian">Tema Obsidiana</option>
            <option value="orbital">Tema Orbital</option>
            <option value="arctic">Tema Claro</option>
          </select>
          <button
            type="button"
            onClick={() => setPresenting(true)}
            className="px-3.5 h-8 rounded-lg text-xs font-semibold nexus-accent-bg text-slate-950 inline-flex items-center gap-1.5"
          >
            <Play size={13} />
            Apresentar
          </button>
        </div>
      </div>

      {/* Main Split: Sidebar Thumbnails + Stage Editor */}
      <div className="flex-1 flex flex-col sm:flex-row min-h-0">
        <div className="sm:w-44 border-b sm:border-b-0 sm:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0A101D] p-2 flex sm:flex-col gap-2 overflow-x-auto sm:overflow-y-auto shrink-0">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`min-w-[120px] sm:min-w-0 sm:w-full p-2.5 rounded-xl text-left border transition-all ${
                idx === activeIndex
                  ? 'nexus-accent-border-strong nexus-accent-soft'
                  : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-white/[0.04]'
              }`}
            >
              <div className="text-[10px] font-mono text-slate-500">Slide {idx + 1}</div>
              <div className="text-xs font-semibold truncate mt-0.5">{s.title || '(Sem título)'}</div>
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col items-center justify-center gap-4">
          {/* 16:9 Live Editable Slide Preview */}
          <div
            className={`w-full max-w-2xl aspect-video rounded-2xl border shadow-2xl p-6 sm:p-10 flex flex-col justify-between ${THEME_CLASSES[current.theme]}`}
          >
            <div>
              <input
                type="text"
                value={current.title}
                onChange={(e) => updateCurrent({title: e.target.value})}
                aria-label="Título do slide"
                className="w-full bg-transparent text-xl sm:text-3xl font-bold focus:outline-none border-b border-transparent focus:border-sky-400/50 pb-1"
              />
              <input
                type="text"
                value={current.subtitle}
                onChange={(e) => updateCurrent({subtitle: e.target.value})}
                aria-label="Subtítulo do slide"
                className="w-full bg-transparent text-xs sm:text-sm opacity-75 mt-1 focus:outline-none"
              />
            </div>

            <textarea
              value={current.body}
              onChange={(e) => updateCurrent({body: e.target.value})}
              aria-label="Conteúdo do slide"
              rows={5}
              className="w-full bg-transparent text-xs sm:text-base leading-relaxed resize-none focus:outline-none mt-4"
            />
          </div>
        </div>
      </div>

      {/* Fullscreen Presentation Overlay */}
      {presenting && (
        <div
          role="dialog"
          aria-label="Modo apresentação"
          className={`fixed inset-0 z-[260] flex flex-col justify-between p-8 sm:p-16 ${THEME_CLASSES[current.theme]}`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-mono opacity-60">
              Slide {activeIndex + 1} / {slides.length}
            </span>
            <button
              type="button"
              onClick={() => setPresenting(false)}
              aria-label="Sair do modo apresentação"
              className="px-3 h-9 rounded-xl bg-black/30 hover:bg-black/50 text-white text-xs inline-flex items-center gap-1.5"
            >
              <X size={14} />
              Sair (Esc)
            </button>
          </div>

          <div className="max-w-4xl mx-auto w-full space-y-4">
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight">{current.title}</h1>
            <p className="text-base sm:text-xl opacity-80">{current.subtitle}</p>
            <div className="pt-4 text-base sm:text-2xl whitespace-pre-line leading-relaxed">
              {current.body}
            </div>
          </div>

          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={activeIndex === 0}
              onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
              aria-label="Slide anterior"
              className="w-10 h-10 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center disabled:opacity-30"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              type="button"
              disabled={activeIndex === slides.length - 1}
              onClick={() => setActiveIndex((i) => Math.min(slides.length - 1, i + 1))}
              aria-label="Próximo slide"
              className="w-10 h-10 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center disabled:opacity-30"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
