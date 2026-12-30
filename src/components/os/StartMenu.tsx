import React, {useMemo, useState} from 'react';
import {Power, RotateCcw, Search, Settings} from 'lucide-react';
import {OS_APPS} from '../../data/apps';
import {AppId} from '../../types/os';
import {useOS} from '../../context/OSContext';
import {AppIcon} from './AppIcon';
import {PWAInstallButton} from './PWAInstallButton';

interface StartMenuProps {
  onClose: () => void;
}

export const StartMenu: React.FC<StartMenuProps> = ({onClose}) => {
  const {openApp, triggerRestart, triggerShutdown} = useOS();
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');

  const categories = ['Todos', 'Google', 'Escritório', 'Produtividade', 'Sistema', 'Mídia', 'Inteligência Artificial', 'Internet'];

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return OS_APPS.filter((app) => {
      if (selectedCategory !== 'Todos' && app.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        app.title.toLowerCase().includes(q) ||
        app.shortTitle.toLowerCase().includes(q) ||
        app.description.toLowerCase().includes(q) ||
        app.category.toLowerCase().includes(q)
      );
    });
  }, [query, selectedCategory]);

  const handleLaunch = (appId: AppId) => {
    openApp(appId);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-label="Menu Iniciar"
      data-testid="start-menu"
      className="fixed bottom-16 left-2 right-2 sm:left-3 sm:right-auto sm:w-[560px] max-h-[calc(100dvh-76px)] z-[120] flex flex-col rounded-2xl bg-white/95 dark:bg-[#0A101D]/96 backdrop-blur-2xl border border-slate-200 dark:border-sky-500/20 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100 animate-nexus-window"
    >
      {/* Header + Search */}
      <div className="p-4 border-b border-slate-200 dark:border-slate-800/80 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <span className="text-sm font-semibold font-display tracking-tight text-slate-900 dark:text-slate-100">
            NEXUS DESKTOP MOBILE
          </span>
          <PWAInstallButton compact />
        </div>

        <label className="relative block">
          <span className="sr-only">Pesquisar aplicativos</span>
          <Search
            size={16}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Pesquisar Excel, Google, Word, Slides, Paint, Terminal..."
            autoFocus
            className="w-full h-11 pl-10 pr-4 rounded-xl text-sm bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-sky-400 transition-colors"
          />
        </label>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-2.5 h-7 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors ${
                selectedCategory === cat
                  ? 'nexus-accent-soft nexus-accent-text border nexus-accent-border'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/[0.06]'
              }`}
            >
              {cat === 'Inteligência Artificial' ? 'IA' : cat}
            </button>
          ))}
        </div>
      </div>

      {/* App Grid */}
      <div className="flex-1 overflow-y-auto nexus-scroll p-4">
        {filteredApps.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Nenhum aplicativo encontrado para &ldquo;{query}&rdquo;.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {filteredApps.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => handleLaunch(app.id)}
                className="flex items-center gap-3 p-2.5 rounded-xl text-left hover:bg-slate-100 dark:hover:bg-white/[0.06] active:scale-[0.99] transition-all nexus-accent-ring min-h-[56px]"
              >
                <AppIcon appId={app.id} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {app.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {app.category}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Footer: Settings + Power Actions */}
      <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800/80 bg-slate-50/90 dark:bg-[#070B14]/90 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => handleLaunch('settings')}
          className="inline-flex items-center gap-2 px-3 py-2 min-h-[40px] rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
        >
          <Settings size={15} />
          Configurações
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onClose();
              triggerRestart();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw size={14} />
            Reiniciar
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              triggerShutdown();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-xl text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/15 transition-colors whitespace-nowrap shrink-0"
          >
            <Power size={14} />
            Desligar
          </button>
        </div>
      </div>
    </div>
  );
};
