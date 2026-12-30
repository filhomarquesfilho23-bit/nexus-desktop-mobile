import React, {useEffect, useRef, useState} from 'react';
import {ROOT_FOLDER_IDS} from '../../data/apps';
import {useOS} from '../../context/OSContext';
import {executeTerminalCommand, formatTerminalPath} from '../../utils/terminal';

interface TerminalLine {
  id: string;
  kind: 'prompt' | 'output' | 'error';
  text: string;
}

export const TerminalApp: React.FC = () => {
  const {
    files,
    createFolderAction,
    createFileAction,
    moveToTrashAction,
    openApp,
    updateSettings,
  } = useOS();

  const [currentFolderId, setCurrentFolderId] = useState<string>(ROOT_FOLDER_IDS.ROOT);
  const [command, setCommand] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState<number>(-1);
  const [lines, setLines] = useState<TerminalLine[]>([
    {
      id: 'init-1',
      kind: 'output',
      text: 'NEXUS Terminal — Ambiente Virtual Integrado',
    },
    {
      id: 'init-2',
      kind: 'output',
      text: 'Digite "help" para listar os comandos disponíveis.',
    },
  ]);

  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [lines]);

  const pathDisplay = formatTerminalPath(files, currentFolderId);

  const runCommand = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;

    const promptEntry: TerminalLine = {
      id: `p-${Date.now()}`,
      kind: 'prompt',
      text: `nexus:${pathDisplay}$ ${trimmed}`,
    };

    const res = executeTerminalCommand(trimmed, files, currentFolderId);

    if (res.clear) {
      setLines([]);
      setHistory((prev) => [trimmed, ...prev].slice(0, 30));
      setHistoryIdx(-1);
      setCommand('');
      return;
    }

    const extraOutput: TerminalLine[] = [];

    if (res.nextFolderId) {
      setCurrentFolderId(res.nextFolderId);
    }

    if (res.action) {
      switch (res.action.type) {
        case 'mkdir': {
          const out = createFolderAction(res.action.parentId, res.action.name);
          if (out.error) {
            extraOutput.push({id: `err-${Date.now()}`, kind: 'error', text: out.error});
          } else {
            extraOutput.push({
              id: `ok-${Date.now()}`,
              kind: 'output',
              text: `Pasta "${res.action.name}" criada.`,
            });
          }
          break;
        }
        case 'touch': {
          const out = createFileAction(res.action.parentId, res.action.name, 'text', {
            content: '',
            mimeType: 'text/plain',
          });
          if (out.error) {
            extraOutput.push({id: `err-${Date.now()}`, kind: 'error', text: out.error});
          } else {
            extraOutput.push({
              id: `ok-${Date.now()}`,
              kind: 'output',
              text: `Arquivo "${res.action.name}" criado.`,
            });
          }
          break;
        }
        case 'rm': {
          const out = moveToTrashAction(res.action.nodeId);
          if (out.error) {
            extraOutput.push({id: `err-${Date.now()}`, kind: 'error', text: out.error});
          } else {
            extraOutput.push({
              id: `ok-${Date.now()}`,
              kind: 'output',
              text: `"${res.action.name}" movido para a Lixeira.`,
            });
          }
          break;
        }
        case 'open':
          openApp(res.action.appId);
          break;
        case 'theme':
          updateSettings({theme: res.action.mode});
          break;
      }
    }

    const outputLines: TerminalLine[] = res.output.map((line, i) => ({
      id: `o-${Date.now()}-${i}`,
      kind: 'output',
      text: line,
    }));

    setLines((prev) => [...prev, promptEntry, ...outputLines, ...extraOutput]);
    setHistory((prev) => [trimmed, ...prev].slice(0, 30));
    setHistoryIdx(-1);
    setCommand('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (history.length === 0) return;
      const next = Math.min(history.length - 1, historyIdx + 1);
      setHistoryIdx(next);
      setCommand(history[next]);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIdx <= 0) {
        setHistoryIdx(-1);
        setCommand('');
      } else {
        const next = historyIdx - 1;
        setHistoryIdx(next);
        setCommand(history[next]);
      }
    }
  };

  return (
    <div
      onClick={() => inputRef.current?.focus()}
      className="flex-1 flex flex-col min-h-0 bg-[#05080F] text-slate-100 font-mono text-xs sm:text-[13px] p-4 cursor-text"
    >
      <div className="flex-1 overflow-y-auto nexus-scroll space-y-1.5 pr-1">
        {lines.map((line) => (
          <div
            key={line.id}
            className={`whitespace-pre-wrap break-words leading-relaxed ${
              line.kind === 'prompt'
                ? 'nexus-accent-text font-semibold'
                : line.kind === 'error'
                ? 'text-red-400'
                : 'text-slate-200'
            }`}
          >
            {line.text}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runCommand(command);
        }}
        className="mt-3 pt-2.5 border-t border-slate-800/90 flex items-center gap-2"
      >
        <span className="nexus-accent-text font-semibold shrink-0">
          nexus:{pathDisplay}$
        </span>
        <label className="flex-1">
          <span className="sr-only">Comando do terminal</span>
          <input
            ref={inputRef}
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            onKeyDown={handleKeyDown}
            autoFocus
            spellCheck={false}
            autoComplete="off"
            placeholder="Digite um comando (ex: help, ls, mkdir Projetos)"
            className="w-full bg-transparent text-slate-100 placeholder:text-slate-600 focus:outline-none"
          />
        </label>
        <button
          type="submit"
          className="px-3 h-8 rounded-lg text-xs font-sans font-semibold nexus-accent-bg text-slate-950 shrink-0"
        >
          Executar
        </button>
      </form>
    </div>
  );
};
