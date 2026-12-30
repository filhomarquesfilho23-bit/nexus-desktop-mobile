import React, {useMemo, useState} from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';

interface CalendarPopoverProps {
  now: Date;
  onClose: () => void;
}

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export const CalendarPopover: React.FC<CalendarPopoverProps> = ({now, onClose}) => {
  const [viewMonth, setViewMonth] = useState(
    () => new Date(now.getFullYear(), now.getMonth(), 1)
  );

  const monthLabel = useMemo(
    () =>
      viewMonth.toLocaleDateString('pt-BR', {
        month: 'long',
        year: 'numeric',
      }),
    [viewMonth]
  );

  const days = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const cells: Array<{day: number | null; isToday: boolean}> = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push({day: null, isToday: false});
    }
    for (let d = 1; d <= totalDays; d++) {
      const isToday =
        d === now.getDate() && month === now.getMonth() && year === now.getFullYear();
      cells.push({day: d, isToday});
    }
    return cells;
  }, [viewMonth, now]);

  const timeString = now.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const fullDateString = now.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div
      role="dialog"
      aria-label="Relógio e Calendário"
      className="fixed bottom-16 right-3 z-[120] w-[308px] max-w-[calc(100vw-24px)] rounded-2xl bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur-xl border border-slate-200 dark:border-slate-800 shadow-2xl p-4 text-slate-900 dark:text-slate-100 animate-nexus-window"
    >
      <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="text-2xl font-semibold font-mono tabular-nums tracking-tight nexus-accent-text">
          {timeString}
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 capitalize mt-0.5">
          {fullDateString}
        </div>
      </div>

      <div className="flex items-center justify-between mt-3 mb-2">
        <span className="text-sm font-semibold font-display capitalize">{monthLabel}</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Mês anterior"
            onClick={() =>
              setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))
            }
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors"
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            aria-label="Próximo mês"
            onClick={() =>
              setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))
            }
            className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
        {WEEKDAYS.map((w) => (
          <div key={w} className="py-1">
            {w}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs font-mono tabular-nums">
        {days.map((cell, idx) =>
          cell.day === null ? (
            <div key={`empty-${idx}`} className="h-8" />
          ) : (
            <button
              key={`day-${cell.day}`}
              type="button"
              onClick={onClose}
              className={`h-8 rounded-lg flex items-center justify-center transition-colors ${
                cell.isToday
                  ? 'nexus-accent-bg text-slate-950 font-bold'
                  : 'hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-800 dark:text-slate-200'
              }`}
            >
              {cell.day}
            </button>
          )
        )}
      </div>
    </div>
  );
};
