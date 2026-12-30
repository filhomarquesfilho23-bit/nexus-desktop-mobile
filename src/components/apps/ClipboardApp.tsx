import React, {useMemo, useState} from 'react';
import {ClipboardPaste, Copy, Pin, Plus, Search, Trash2} from 'lucide-react';
import {useOS} from '../../context/OSContext';

export const ClipboardApp: React.FC = () => {
  const {
    clipboardHistory,
    addClipboardItem,
    togglePinClipboardItem,
    removeClipboardItem,
    clearClipboardHistory,
    showToast,
  } = useOS();
  const [query, setQuery] = useState('');
  const [manualText, setManualText] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...clipboardHistory].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.createdAt - a.createdAt;
    });
    if (!q) return sorted;
    return sorted.filter((c) => c.text.toLowerCase().includes(q));
  }, [clipboardHistory, query]);

  const handleReadDeviceClipboard = async () => {
    try {
      if (!navigator.clipboard?.readText) {
        showToast('Seu navegador não permite leitura automática da área de transferência.', 'info');
        return;
      }
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        showToast('A área de transferência do aparelho está vazia.', 'info');
        return;
      }
      addClipboardItem(text);
      showToast('Texto importado da área de transferência.', 'success');
    } catch {
      showToast('Permissão negada para ler a área de transferência.', 'info');
    }
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Copiado para reutilizar.', 'success');
    } catch {
      showToast('Não foi possível copiar automaticamente.', 'error');
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-slate-50 dark:bg-[#070B14] overflow-hidden p-4 gap-3">
      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex-1 min-w-[180px] relative">
          <span className="sr-only">Buscar no histórico</span>
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar textos copiados..."
            className="w-full h-9 pl-9 pr-3 rounded-xl text-xs bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-400"
          />
        </label>

        <button
          type="button"
          onClick={() => void handleReadDeviceClipboard()}
          className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl text-xs font-medium bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700"
        >
          <ClipboardPaste size={13} className="nexus-accent-text" />
          Colar do Aparelho
        </button>

        <button
          type="button"
          onClick={clearClipboardHistory}
          className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl text-xs font-medium text-red-500 bg-red-500/10 hover:bg-red-500/20"
        >
          <Trash2 size={13} />
          Limpar
        </button>
      </div>

      {/* Quick Save Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!manualText.trim()) return;
          addClipboardItem(manualText);
          setManualText('');
          showToast('Trecho salvo no histórico.', 'success');
        }}
        className="flex items-center gap-2"
      >
        <input
          type="text"
          value={manualText}
          onChange={(e) => setManualText(e.target.value)}
          placeholder="Salvar um texto rápido para reutilizar depois..."
          aria-label="Salvar texto no histórico"
          className="flex-1 h-9 px-3 rounded-xl text-xs bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-400"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1 px-3 h-9 rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950"
        >
          <Plus size={14} />
          Salvar
        </button>
      </form>

      {/* History List */}
      <div className="flex-1 overflow-y-auto nexus-scroll space-y-2">
        {filtered.length === 0 ? (
          <div className="text-center py-12 text-xs text-slate-500 dark:text-slate-400">
            Todo texto copiado ou recortado dentro do NEXUS aparece automaticamente aqui.
          </div>
        ) : (
          filtered.map((item) => (
            <div
              key={item.id}
              className={`rounded-xl p-3 border bg-white dark:bg-[#0D1424] flex flex-col gap-2 ${
                item.pinned
                  ? 'nexus-accent-border-strong'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <p className="text-xs leading-relaxed whitespace-pre-wrap break-words line-clamp-4">
                {item.text}
              </p>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80">
                <span className="text-[11px] font-mono text-slate-400">
                  {new Date(item.createdAt).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                  {item.pinned ? ' · Fixado' : ''}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => void handleCopy(item.text)}
                    className="inline-flex items-center gap-1 px-2.5 h-7 rounded-lg text-[11px] font-semibold nexus-accent-soft nexus-accent-text hover:opacity-85"
                  >
                    <Copy size={12} />
                    Copiar
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePinClipboardItem(item.id)}
                    aria-label={item.pinned ? 'Desafixar item' : 'Fixar item'}
                    className={`w-7 h-7 rounded-lg flex items-center justify-center ${
                      item.pinned
                        ? 'nexus-accent-bg text-slate-950'
                        : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10'
                    }`}
                  >
                    <Pin size={12} />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeClipboardItem(item.id)}
                    aria-label="Excluir item"
                    className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-500/10"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
