import React, {useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Globe,
  Lock,
  RefreshCw,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import {useOnlineStatus} from '../../hooks/usePWAInstall';

const QUICK_SITES = [
  {title: 'Wikipédia (PT)', url: 'https://pt.wikipedia.org/wiki/Wikip%C3%A9dia:P%C3%A1gina_principal'},
  {title: 'OpenStreetMap', url: 'https://www.openstreetmap.org/export/embed.html?bbox=-46.75%2C-23.65%2C-46.50%2C-23.45&layer=mapnik'},
  {title: 'MDN Web Docs', url: 'https://developer.mozilla.org/pt-BR/'},
  {title: 'Internet Archive', url: 'https://archive.org/'},
];

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return QUICK_SITES[0].url;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.includes('.') && !trimmed.includes(' ')) {
    return `https://${trimmed}`;
  }
  return `https://pt.wikipedia.org/w/index.php?search=${encodeURIComponent(trimmed)}`;
}

export const BrowserApp: React.FC<{initialUrl?: string}> = ({initialUrl}) => {
  const isOnline = useOnlineStatus();
  const [history, setHistory] = useState<string[]>([initialUrl || QUICK_SITES[0].url]);
  const [index, setIndex] = useState(0);
  const [addressInput, setAddressInput] = useState(initialUrl || QUICK_SITES[0].url);
  const [reloadNonce, setReloadNonce] = useState(0);

  const currentUrl = history[index];

  const navigate = (rawTarget: string) => {
    const normalized = normalizeUrl(rawTarget);
    const nextHistory = [...history.slice(0, index + 1), normalized];
    setHistory(nextHistory);
    setIndex(nextHistory.length - 1);
    setAddressInput(normalized);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(addressInput);
  };

  const goBack = () => {
    if (index <= 0) return;
    const nextIdx = index - 1;
    setIndex(nextIdx);
    setAddressInput(history[nextIdx]);
  };

  const goForward = () => {
    if (index >= history.length - 1) return;
    const nextIdx = index + 1;
    setIndex(nextIdx);
    setAddressInput(history[nextIdx]);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Navigation Bar */}
      <div className="p-2.5 border-b border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1220] flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={goBack}
            disabled={index <= 0}
            aria-label="Voltar página"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-35"
          >
            <ArrowLeft size={16} />
          </button>
          <button
            type="button"
            onClick={goForward}
            disabled={index >= history.length - 1}
            aria-label="Avançar página"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 disabled:opacity-35"
          >
            <ArrowRight size={16} />
          </button>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            aria-label="Recarregar página"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <RefreshCw size={15} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 min-w-[180px] flex items-center gap-2">
          <div className="relative flex-1">
            <Lock
              size={13}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-500 pointer-events-none"
            />
            <input
              type="text"
              value={addressInput}
              onChange={(e) => setAddressInput(e.target.value)}
              aria-label="Endereço da web ou busca"
              placeholder="Digite um endereço HTTPS ou pesquise..."
              className="w-full h-9 pl-8 pr-3 rounded-lg text-xs font-mono bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-400"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 h-9 rounded-lg text-xs font-semibold nexus-accent-bg text-slate-950 shrink-0"
          >
            Ir
          </button>
        </form>

        <a
          href={currentUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Abrir página no navegador externo"
          title="Abrir no navegador nativo"
          className="h-9 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 shrink-0 whitespace-nowrap"
        >
          <ExternalLink size={14} />
          <span className="hidden sm:inline">Abrir Externo</span>
        </a>
      </div>

      {/* Bookmarks Bar */}
      <div className="px-3 py-1.5 border-b border-slate-200/80 dark:border-slate-800/70 bg-slate-50 dark:bg-[#090F1B] flex items-center gap-2 overflow-x-auto nexus-scroll">
        {QUICK_SITES.map((site) => (
          <button
            key={site.title}
            type="button"
            onClick={() => navigate(site.url)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10 whitespace-nowrap shrink-0 transition-colors"
          >
            <Globe size={12} className="nexus-accent-text" />
            {site.title}
          </button>
        ))}
      </div>

      {/* Viewport */}
      {!isOnline ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center gap-3">
          <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500">
            <WifiOff size={26} />
          </div>
          <h3 className="text-base font-display font-semibold">Sem conexão com a internet</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm leading-relaxed">
            O dispositivo está offline no momento. O navegador NEXUS não simula páginas da web sem
            rede ativa. Conecte-se ao Wi-Fi ou dados móveis para continuar navegando.
          </p>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="mt-2 px-4 py-2 rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950"
          >
            Verificar conexão novamente
          </button>
        </div>
      ) : (
        <div className="flex-1 flex flex-col min-h-0 relative bg-white">
          <div className="px-3 py-1.5 bg-slate-100 dark:bg-[#0D1424] border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5 truncate">
              <ShieldCheck size={13} className="nexus-accent-text shrink-0" />
              Modo seguro integrado. Sites que bloqueiam incorporação podem ser abertos no botão
              &ldquo;Abrir Externo&rdquo;.
            </span>
          </div>
          <iframe
            key={`${currentUrl}-${reloadNonce}`}
            src={currentUrl}
            title="Navegador NEXUS"
            sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
            referrerPolicy="no-referrer"
            className="flex-1 w-full h-full border-0 bg-white"
          />
        </div>
      )}
    </div>
  );
};
