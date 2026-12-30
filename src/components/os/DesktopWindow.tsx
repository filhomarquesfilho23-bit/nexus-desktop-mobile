import React, {useRef} from 'react';
import {Maximize2, Minimize2, Minus, PanelLeft, PanelRight, X} from 'lucide-react';
import {WindowInstance} from '../../types/os';
import {useOS} from '../../context/OSContext';
import {AppIcon} from './AppIcon';

interface DesktopWindowProps {
  win: WindowInstance;
  isFocused: boolean;
  children: React.ReactNode;
}

export const DesktopWindow: React.FC<DesktopWindowProps> = ({win, isFocused, children}) => {
  const {
    focusWin,
    minimizeWin,
    toggleMaximizeWin,
    snapWin,
    resizeWin,
    closeWin,
    moveWin,
    viewport,
  } = useOS();

  const dragRef = useRef<{startX: number; startY: number; origX: number; origY: number} | null>(
    null
  );
  const resizeRef = useRef<{startX: number; startY: number; origW: number; origH: number} | null>(
    null
  );

  if (win.minimized) return null;

  const isMobile = viewport.width < 768;
  const isFull = win.maximized || isMobile;
  const isSnapped = !isFull && (win.snap === 'left' || win.snap === 'right');

  const handleDragDown = (e: React.PointerEvent<HTMLDivElement>) => {
    focusWin(win.id);
    if (isFull) return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
    };
  };

  const handleDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    moveWin(win.id, dragRef.current.origX + dx, dragRef.current.origY + dy);
  };

  const handleDragUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    dragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const handleResizeDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    focusWin(win.id);
    if (isFull) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    resizeRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origW: win.width,
      origH: win.height,
    };
  };

  const handleResizeMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizeRef.current) return;
    const dx = e.clientX - resizeRef.current.startX;
    const dy = e.clientY - resizeRef.current.startY;
    resizeWin(win.id, resizeRef.current.origW + dx, resizeRef.current.origH + dy);
  };

  const handleResizeUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!resizeRef.current) return;
    resizeRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const positionStyle: React.CSSProperties = isFull
    ? {
        left: 0,
        top: 0,
        width: '100%',
        height: 'calc(100% - 56px)',
        zIndex: win.zIndex,
      }
    : {
        left: win.x,
        top: win.y,
        width: win.width,
        height: win.height,
        zIndex: win.zIndex,
      };

  return (
    <section
      role="dialog"
      aria-label={win.title}
      data-testid={`window-${win.appId}`}
      style={positionStyle}
      onMouseDown={() => focusWin(win.id)}
      className={`fixed flex flex-col overflow-hidden animate-nexus-window transition-shadow duration-150 ${
        isFull || isSnapped
          ? 'rounded-none bg-slate-50 dark:bg-[#080C15]'
          : 'rounded-2xl bg-white dark:bg-[#090E19]'
      } ${
        isFocused ? 'nexus-window-active' : 'nexus-window-inactive'
      } text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800`}
    >
      {/* Window Title Bar */}
      <div
        onPointerDown={handleDragDown}
        onPointerMove={handleDragMove}
        onPointerUp={handleDragUp}
        onDoubleClick={() => {
          if (!isMobile) toggleMaximizeWin(win.id);
        }}
        className={`flex items-center justify-between gap-2 h-11 px-3 shrink-0 select-none border-b ${
          isFull ? 'cursor-default' : 'cursor-grab active:cursor-grabbing'
        } ${
          isFocused
            ? 'bg-slate-100 dark:bg-[#0E1626] border-slate-200 dark:border-slate-800'
            : 'bg-slate-50 dark:bg-[#0B111E] border-slate-200/80 dark:border-slate-800/70'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <AppIcon appId={win.appId} size="xs" />
          <h2 className="text-sm font-semibold font-display tracking-tight truncate">
            {win.title}
          </h2>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!isMobile && (
            <>
              <button
                type="button"
                onClick={() => snapWin(win.id, 'left')}
                aria-label={`Dividir ${win.title} à esquerda`}
                title="Encaixar à esquerda (Tela dividida)"
                className={`min-w-[30px] min-h-[30px] rounded-lg flex items-center justify-center transition-colors nexus-accent-ring ${
                  win.snap === 'left'
                    ? 'nexus-accent-soft nexus-accent-text'
                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/80 dark:hover:bg-white/10'
                }`}
              >
                <PanelLeft size={14} />
              </button>
              <button
                type="button"
                onClick={() => snapWin(win.id, 'right')}
                aria-label={`Dividir ${win.title} à direita`}
                title="Encaixar à direita (Tela dividida)"
                className={`min-w-[30px] min-h-[30px] rounded-lg flex items-center justify-center transition-colors nexus-accent-ring ${
                  win.snap === 'right'
                    ? 'nexus-accent-soft nexus-accent-text'
                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/80 dark:hover:bg-white/10'
                }`}
              >
                <PanelRight size={14} />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => minimizeWin(win.id)}
            aria-label={`Minimizar ${win.title}`}
            title="Minimizar"
            className="min-w-[36px] min-h-[36px] sm:min-w-[30px] sm:min-h-[30px] rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-white/10 transition-colors nexus-accent-ring"
          >
            <Minus size={15} />
          </button>
          {!isMobile && (
            <button
              type="button"
              onClick={() => toggleMaximizeWin(win.id)}
              aria-label={win.maximized ? `Restaurar ${win.title}` : `Maximizar ${win.title}`}
              title={win.maximized ? 'Restaurar' : 'Maximizar'}
              className="min-w-[30px] min-h-[30px] rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-white/10 transition-colors nexus-accent-ring"
            >
              {win.maximized ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
          )}
          <button
            type="button"
            onClick={() => closeWin(win.id)}
            aria-label={`Fechar ${win.title}`}
            title="Fechar"
            className="min-w-[36px] min-h-[36px] sm:min-w-[30px] sm:min-h-[30px] rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-red-500 hover:text-white transition-colors nexus-accent-ring"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* Window Body */}
      <div className="flex-1 min-h-0 overflow-hidden flex flex-col bg-slate-50 dark:bg-[#080C15]">
        {children}
      </div>

      {/* Bottom-Right Resize Grip (Desktop & Tablet) */}
      {!isFull && (
        <div
          onPointerDown={handleResizeDown}
          onPointerMove={handleResizeMove}
          onPointerUp={handleResizeUp}
          aria-hidden="true"
          title="Arraste para redimensionar"
          className="absolute bottom-0 right-0 w-4 h-4 cursor-nwse-resize z-20 flex items-end justify-end p-1 group"
        >
          <span className="w-2 h-2 border-r-2 border-b-2 border-slate-400/50 group-hover:border-sky-400 rounded-br-[2px]" />
        </div>
      )}
    </section>
  );
};
