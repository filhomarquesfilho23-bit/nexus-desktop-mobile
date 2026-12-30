import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  CalendarCheck2,
  FileText,
  FolderClosed,
  Globe,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {OS_APPS} from '../../data/apps';
import {useOS} from '../../context/OSContext';
import {AppIcon} from './AppIcon';

interface GlobalSearchOverlayProps {
  onClose: () => void;
}

interface SearchResult {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  run: () => void;
}

export const GlobalSearchOverlay: React.FC<GlobalSearchOverlayProps> = ({onClose}) => {
  const {files, tasks, openApp, runAssistantCommand, showToast} = useOS();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    const list: SearchResult[] = [];

    // 1. Apps
    const matchedApps = OS_APPS.filter((a) =>
      !q
        ? true
        : a.title.toLowerCase().includes(q) ||
          a.shortTitle.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q)
    ).slice(0, q ? 8 : 6);

    for (const app of matchedApps) {
      list.push({
        id: `app-${app.id}`,
        group: 'Aplicativos',
        title: app.title,
        subtitle: app.description,
        icon: <AppIcon appId={app.id} size="sm" />,
        run: () => {
          openApp(app.id);
          onClose();
        },
      });
    }

    // 2. Files & Folders
    if (q) {
      const matchedFiles = files
        .filter(
          (f) =>
            !f.trashed &&
            (f.name.toLowerCase().includes(q) ||
              (f.content && f.content.toLowerCase().includes(q)))
        )
        .slice(0, 6);

      for (const node of matchedFiles) {
        list.push({
          id: `file-${node.id}`,
          group: 'Arquivos e Pastas',
          title: node.name,
          subtitle: node.type === 'folder' ? 'Pasta do sistema' : 'Documento salvo no NEXUS',
          icon:
            node.type === 'folder' ? (
              <span className="w-8 h-8 rounded-lg bg-sky-500/15 text-sky-400 flex items-center justify-center">
                <FolderClosed size={16} />
              </span>
            ) : (
              <span className="w-8 h-8 rounded-lg bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
                <FileText size={16} />
              </span>
            ),
          run: () => {
            if (node.type === 'folder') openApp('file-manager', {folderId: node.id});
            else if (node.type === 'text') openApp('notepad', {fileId: node.id});
            else if (node.type === 'image') openApp('gallery', {fileId: node.id});
            else if (node.type === 'video') openApp('video-player', {fileId: node.id});
            onClose();
          },
        });
      }

      // 3. Agenda Tasks
      const matchedTasks = tasks
        .filter((t) => t.title.toLowerCase().includes(q))
        .slice(0, 4);

      for (const task of matchedTasks) {
        list.push({
          id: `task-${task.id}`,
          group: 'Agenda e Tarefas',
          title: task.title,
          subtitle: `Prazo: ${task.dueDate} · ${task.completed ? 'Concluída' : 'Pendente'}`,
          icon: (
            <span className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <CalendarCheck2 size={16} />
            </span>
          ),
          run: () => {
            openApp('agenda');
            onClose();
          },
        });
      }

      // 4. Web search & AI command
      list.push({
        id: 'action-web',
        group: 'Ações Rápidas',
        title: `Pesquisar "${query.trim()}" na internet`,
        subtitle: 'Abre no Navegador de Internet do NEXUS',
        icon: (
          <span className="w-8 h-8 rounded-lg bg-sky-500/15 text-sky-400 flex items-center justify-center">
            <Globe size={16} />
          </span>
        ),
        run: () => {
          openApp('browser', {
            url: `https://www.google.com/search?q=${encodeURIComponent(query.trim())}`,
          });
          onClose();
        },
      });

      list.push({
        id: 'action-ai',
        group: 'Ações Rápidas',
        title: `Pedir ao NEXUS AI: "${query.trim()}"`,
        subtitle: 'Executa comando inteligente ou responde sua dúvida',
        icon: (
          <span className="w-8 h-8 rounded-lg nexus-accent-soft nexus-accent-text flex items-center justify-center">
            <Sparkles size={16} />
          </span>
        ),
        run: () => {
          const text = query.trim();
          onClose();
          showToast('Executando pedido no NEXUS AI...', 'info');
          void runAssistantCommand(text, 'chat').then((res) => {
            if (res.executedLogs.length > 0) {
              showToast(`NEXUS AI: ${res.executedLogs[0]}`, 'success');
            } else {
              openApp('nexus-ai');
            }
          });
        },
      });
    }

    return list;
  }, [query, files, tasks, openApp, runAssistantCommand, showToast, onClose]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((i) => Math.min(results.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && results[selectedIndex]) {
        e.preventDefault();
        results[selectedIndex].run();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [results, selectedIndex, onClose]);

  return (
    <div
      role="dialog"
      aria-label="Busca Global NEXUS"
      data-testid="global-search-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[210] bg-black/55 backdrop-blur-sm flex items-start justify-center pt-[10vh] px-3"
    >
      <div className="w-full max-w-xl rounded-2xl bg-white/97 dark:bg-[#0A111F]/97 border border-slate-200 dark:border-sky-500/35 shadow-2xl overflow-hidden animate-nexus-window">
        {/* Search bar */}
        <div className="flex items-center gap-2.5 px-4 h-14 border-b border-slate-200 dark:border-slate-800">
          <Search size={18} className="nexus-accent-text shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar apps, arquivos, notas, tarefas ou comandos..."
            aria-label="Campo de busca global"
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded-md text-[10px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-500">
            ESC
          </kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar busca global"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <X size={16} />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[55vh] overflow-y-auto nexus-scroll p-2 space-y-1">
          {results.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500">
              Nenhum resultado encontrado.
            </div>
          ) : (
            results.map((item, idx) => {
              const showGroup = idx === 0 || results[idx - 1].group !== item.group;
              const active = idx === selectedIndex;
              return (
                <React.Fragment key={item.id}>
                  {showGroup && (
                    <div className="px-2.5 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {item.group}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setSelectedIndex(idx)}
                    onClick={item.run}
                    className={`w-full flex items-center gap-3 px-2.5 py-2 rounded-xl text-left transition-colors ${
                      active
                        ? 'nexus-accent-soft text-slate-950 dark:text-white'
                        : 'hover:bg-slate-100 dark:hover:bg-white/5 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {item.icon}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold truncate">{item.title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
