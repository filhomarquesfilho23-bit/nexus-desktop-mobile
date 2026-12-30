import React, {useCallback, useEffect, useState} from 'react';
import {
  Calendar,
  CheckCircle2,
  Circle,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Globe,
  HardDrive,
  Languages,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Plus,
  Presentation,
  RefreshCw,
  Search,
  Send,
  Trash2,
  Video,
  Youtube,
  BookOpen,
  StickyNote,
  ClipboardList,
  Image as ImageIcon,
} from 'lucide-react';
import {useOS} from '../../context/OSContext';
import {useGoogleAuth} from '../../services/googleAuth';
import {
  CalendarEventItem,
  createCalendarEvent,
  createGoogleDoc,
  createGoogleTask,
  deleteCalendarEvent,
  deleteGoogleTask,
  DriveFileItem,
  getSpreadsheetDetails,
  GmailMessageSummary,
  GoogleTaskItem,
  listCalendarEvents,
  listDriveFiles,
  listGmailMessages,
  listGoogleTasks,
  readGoogleDocText,
  readGooglePresentation,
  readSpreadsheetRange,
  sendGmailMessage,
  SlideSummary,
  toggleGoogleTask,
  WorkspaceAuthError,
} from '../../services/googleWorkspace';
import {ConfirmActionModal} from '../os/ConfirmActionModal';

type GoogleTab =
  | 'drive'
  | 'gmail'
  | 'sheets'
  | 'docs'
  | 'slides'
  | 'calendar'
  | 'tasks'
  | 'all-google';

interface PendingConfirm {
  title: string;
  description: string;
  confirmLabel: string;
  danger?: boolean;
  action: () => Promise<void>;
}

const GOOGLE_WEB_SERVICES = [
  {
    name: 'Google Busca',
    desc: 'Pesquisa web completa',
    url: 'https://www.google.com',
    icon: Search,
    color: 'text-sky-400',
  },
  {
    name: 'YouTube',
    desc: 'Vídeos, música e transmissões',
    url: 'https://www.youtube.com',
    icon: Youtube,
    color: 'text-red-400',
  },
  {
    name: 'Google Maps',
    desc: 'Mapas, rotas e locais',
    url: 'https://maps.google.com',
    icon: MapPin,
    color: 'text-emerald-400',
  },
  {
    name: 'Google Tradutor',
    desc: 'Tradução instantânea de idiomas',
    url: 'https://translate.google.com',
    icon: Languages,
    color: 'text-blue-400',
  },
  {
    name: 'Google Meet',
    desc: 'Videochamadas e reuniões',
    url: 'https://meet.google.com',
    icon: Video,
    color: 'text-teal-400',
  },
  {
    name: 'Google Fotos',
    desc: 'Backup e álbuns na nuvem',
    url: 'https://photos.google.com',
    icon: ImageIcon,
    color: 'text-amber-400',
  },
  {
    name: 'Google Keep',
    desc: 'Notas rápidas e listas',
    url: 'https://keep.google.com',
    icon: StickyNote,
    color: 'text-yellow-400',
  },
  {
    name: 'Google Forms',
    desc: 'Formulários e pesquisas',
    url: 'https://docs.google.com/forms',
    icon: ClipboardList,
    color: 'text-violet-400',
  },
  {
    name: 'Google Classroom',
    desc: 'Turmas, aulas e atividades',
    url: 'https://classroom.google.com',
    icon: BookOpen,
    color: 'text-emerald-400',
  },
  {
    name: 'Google Notícias',
    desc: 'Principais manchetes do dia',
    url: 'https://news.google.com',
    icon: Globe,
    color: 'text-sky-300',
  },
];

const WORKSPACE_TABS: Array<{id: GoogleTab; label: string; icon: React.ComponentType<{size?: number}>}> = [
  {id: 'drive', label: 'Drive', icon: HardDrive},
  {id: 'gmail', label: 'Gmail', icon: Mail},
  {id: 'sheets', label: 'Sheets', icon: FileSpreadsheet},
  {id: 'docs', label: 'Docs', icon: FileText},
  {id: 'slides', label: 'Slides', icon: Presentation},
  {id: 'calendar', label: 'Agenda', icon: Calendar},
  {id: 'tasks', label: 'Tasks', icon: CheckCircle2},
  {id: 'all-google', label: 'Todos Google', icon: Globe},
];

interface GoogleSuiteAppProps {
  initialTab?: string;
}

export const GoogleSuiteApp: React.FC<GoogleSuiteAppProps> = ({initialTab}) => {
  const {openApp, showToast} = useOS();
  const {
    user,
    accessToken,
    isCheckingAuth,
    needsAuth,
    isSigningIn,
    authNotice,
    signIn,
    signOut,
    handleTokenExpired,
  } = useGoogleAuth();

  const [activeTab, setActiveTab] = useState<GoogleTab>(() => {
    const valid = WORKSPACE_TABS.find((t) => t.id === initialTab);
    return valid ? valid.id : 'drive';
  });

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Live API states (never seeded with fake data)
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [gmailMessages, setGmailMessages] = useState<GmailMessageSummary[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([]);
  const [googleTasks, setGoogleTasks] = useState<GoogleTaskItem[]>([]);

  // Detail preview states
  const [docPreview, setDocPreview] = useState<{title: string; text: string} | null>(null);
  const [slidesPreview, setSlidesPreview] = useState<{title: string; slides: SlideSummary[]} | null>(
    null
  );

  // Compose / create form states
  const [mailTo, setMailTo] = useState('');
  const [mailSubject, setMailSubject] = useState('');
  const [mailBody, setMailBody] = useState('');

  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocText, setNewDocText] = useState('');

  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventDate, setNewEventDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [newEventStart, setNewEventStart] = useState('10:00');
  const [newEventEnd, setNewEventEnd] = useState('11:00');

  const [newTaskTitle, setNewTaskTitle] = useState('');

  // Mandatory confirmation dialog for every mutating/destructive Workspace API call
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const handleApiError = useCallback(
    (err: unknown) => {
      if (err instanceof WorkspaceAuthError) {
        handleTokenExpired();
        return;
      }
      setErrorMsg(
        err instanceof Error ? err.message : 'Não foi possível carregar dados do Google Workspace.'
      );
    },
    [handleTokenExpired]
  );

  const fetchTabData = useCallback(
    async (tab: GoogleTab, q = '') => {
      if (!accessToken || tab === 'all-google') return;
      setLoading(true);
      setErrorMsg(null);
      try {
        if (tab === 'drive') {
          setDriveFiles(await listDriveFiles(accessToken, q));
        } else if (tab === 'sheets') {
          setDriveFiles(
            await listDriveFiles(accessToken, q, 'application/vnd.google-apps.spreadsheet')
          );
        } else if (tab === 'docs') {
          setDriveFiles(
            await listDriveFiles(accessToken, q, 'application/vnd.google-apps.document')
          );
        } else if (tab === 'slides') {
          setDriveFiles(
            await listDriveFiles(accessToken, q, 'application/vnd.google-apps.presentation')
          );
        } else if (tab === 'gmail') {
          setGmailMessages(await listGmailMessages(accessToken, q));
        } else if (tab === 'calendar') {
          setCalendarEvents(await listCalendarEvents(accessToken));
        } else if (tab === 'tasks') {
          setGoogleTasks(await listGoogleTasks(accessToken));
        }
      } catch (err) {
        handleApiError(err);
      } finally {
        setLoading(false);
      }
    },
    [accessToken, handleApiError]
  );

  useEffect(() => {
    if (!needsAuth && accessToken && activeTab !== 'all-google') {
      void fetchTabData(activeTab);
    }
  }, [needsAuth, accessToken, activeTab, fetchTabData]);

  const executeConfirmedAction = async () => {
    if (!pendingConfirm) return;
    setConfirmBusy(true);
    try {
      await pendingConfirm.action();
      setPendingConfirm(null);
    } catch (err) {
      handleApiError(err);
      setPendingConfirm(null);
    } finally {
      setConfirmBusy(false);
    }
  };

  const handleOpenSheetInExcel = async (file: DriveFileItem) => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const details = await getSpreadsheetDetails(accessToken, file.id);
      const firstSheet = details.sheets[0]?.title ?? 'Página1';
      const rows = await readSpreadsheetRange(accessToken, file.id, firstSheet);
      openApp('spreadsheet', {
        sheetData: {
          title: details.title,
          rows,
          googleSpreadsheetId: file.id,
          googleSheetTitle: firstSheet,
        },
      });
      showToast(`"${details.title}" aberta no NEXUS Planilhas (Excel).`, 'success');
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleInspectDoc = async (file: DriveFileItem) => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const content = await readGoogleDocText(accessToken, file.id);
      setDocPreview(content);
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoading(false);
    }
  };

  const handleInspectSlides = async (file: DriveFileItem) => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const deck = await readGooglePresentation(accessToken, file.id);
      setSlidesPreview(deck);
    } catch (err) {
      handleApiError(err);
    } finally {
      setLoading(false);
    }
  };

  const renderAllGoogleServices = () => (
    <div className="p-4 space-y-4">
      <div>
        <h3 className="text-sm font-semibold">Todos os Serviços Google</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Acesso rápido aos serviços web oficiais do ecossistema Google diretamente pelo seu ambiente NEXUS.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {GOOGLE_WEB_SERVICES.map((svc) => {
          const Icon = svc.icon;
          return (
            <div
              key={svc.name}
              className="rounded-xl p-3.5 bg-white dark:bg-[#0D1525] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl bg-slate-100 dark:bg-white/[0.05] flex items-center justify-center shrink-0 ${svc.color}`}
                >
                  <Icon size={18} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{svc.name}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {svc.desc}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => openApp('browser', {url: svc.url})}
                  aria-label={`Abrir ${svc.name} no navegador NEXUS`}
                  className="px-2.5 h-8 rounded-lg text-[11px] font-medium bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15"
                >
                  Abrir
                </button>
                <a
                  href={svc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Abrir ${svc.name} em nova aba`}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-white/10"
                >
                  <ExternalLink size={13} />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  // Checking auth state
  if (isCheckingAuth) {
    return (
      <div className="h-full flex items-center justify-center bg-slate-50 dark:bg-[#070B13]">
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <Loader2 size={16} className="animate-spin nexus-accent-text" />
          Verificando conexão Google Workspace...
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full flex flex-col bg-slate-50 dark:bg-[#070B13] text-slate-900 dark:text-slate-100">
      {/* Top Bar */}
      <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1220] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 overflow-x-auto">
          {WORKSPACE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setDocPreview(null);
                  setSlidesPreview(null);
                  setErrorMsg(null);
                }}
                className={`px-2.5 h-8 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                  active
                    ? 'nexus-accent-soft nexus-accent-text border nexus-accent-border'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10'
                }`}
              >
                <Icon size={14} />
                {tab.label}
              </button>
            );
          })}
        </div>

        {!needsAuth && user && (
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[160px]">
              {user.email}
            </span>
            <button
              type="button"
              onClick={signOut}
              aria-label="Desconectar conta Google"
              className="px-2.5 h-8 rounded-lg text-xs font-medium bg-slate-100 dark:bg-white/10 hover:bg-red-500/15 hover:text-red-400 inline-flex items-center gap-1"
            >
              <LogOut size={13} />
              Sair
            </button>
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto nexus-scroll">
        {activeTab === 'all-google' ? (
          renderAllGoogleServices()
        ) : needsAuth ? (
          /* Signed-Out Workspace Connect Screen (Zero Fake Data) */
          <div className="h-full flex flex-col items-center justify-center p-6 text-center max-w-lg mx-auto">
            <div className="w-14 h-14 rounded-2xl bg-white dark:bg-[#0E1728] border border-slate-200 dark:border-slate-800 shadow-lg flex items-center justify-center mb-4">
              <svg viewBox="0 0 48 48" className="w-8 h-8" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
            </div>
            <h2 className="text-lg font-semibold">Conecte seu Google Workspace</h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
              Entre com sua conta Google para acessar em tempo real seus arquivos do{' '}
              <strong>Google Drive</strong>, e-mails do <strong>Gmail</strong>, planilhas do{' '}
              <strong>Google Sheets</strong> (com edição no NEXUS Excel),{' '}
              <strong>Google Docs</strong>, <strong>Google Slides</strong>,{' '}
              <strong>Google Calendar</strong> e <strong>Google Tasks</strong>.
            </p>

            {authNotice && (
              <div className="mt-4 px-3.5 py-2.5 rounded-xl text-xs bg-amber-500/15 border border-amber-500/30 text-amber-300">
                {authNotice}
              </div>
            )}

            <button
              type="button"
              onClick={signIn}
              disabled={isSigningIn}
              aria-label="Sign in with Google"
              className="mt-5 h-11 px-5 rounded-xl bg-white text-slate-900 border border-slate-300 hover:bg-slate-50 active:scale-[0.98] shadow-md transition-all inline-flex items-center gap-3 text-sm font-medium disabled:opacity-60"
            >
              <svg viewBox="0 0 48 48" className="w-5 h-5 shrink-0" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span>{isSigningIn ? 'Conectando...' : 'Entrar com o Google'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('all-google')}
              className="mt-4 text-xs nexus-accent-text hover:underline"
            >
              Ou abrir atalhos web (Busca, YouTube, Maps, Tradutor, Meet) →
            </button>
          </div>
        ) : (
          /* Signed-In Live Google Workspace Views */
          <div className="p-4 space-y-4">
            {/* Search & Refresh Toolbar for Drive/Gmail/Docs/Sheets/Slides */}
            <div className="flex flex-wrap items-center gap-2">
              {['drive', 'gmail', 'sheets', 'docs', 'slides'].includes(activeTab) && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void fetchTabData(activeTab, searchQuery);
                  }}
                  className="flex-1 min-w-[200px] flex items-center gap-2"
                >
                  <div className="relative flex-1">
                    <Search
                      size={14}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Pesquisar nos seus dados do Google..."
                      className="w-full h-9 pl-8 pr-3 rounded-xl text-xs bg-white dark:bg-[#0D1525] border border-slate-300 dark:border-slate-700 focus:outline-none focus:border-sky-400"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-3 h-9 rounded-xl text-xs font-medium nexus-accent-bg text-slate-950"
                  >
                    Buscar
                  </button>
                </form>
              )}
              <button
                type="button"
                onClick={() => void fetchTabData(activeTab, searchQuery)}
                disabled={loading}
                className="px-3 h-9 rounded-xl text-xs font-medium bg-white dark:bg-[#0D1525] border border-slate-300 dark:border-slate-700 inline-flex items-center gap-1.5"
              >
                <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
                Atualizar
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-500/15 border border-red-500/30 text-xs text-red-300 flex items-center justify-between gap-2">
                <span>{errorMsg}</span>
                <button
                  type="button"
                  onClick={() => void fetchTabData(activeTab, searchQuery)}
                  className="px-2.5 py-1 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-100"
                >
                  Tentar novamente
                </button>
              </div>
            )}

            {/* Loading Skeleton */}
            {loading && (
              <div className="space-y-2" aria-label="Carregando dados do Google">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-14 rounded-xl bg-slate-200/70 dark:bg-white/[0.05] animate-pulse"
                  />
                ))}
              </div>
            )}

            {/* DRIVE / SHEETS / DOCS / SLIDES */}
            {!loading && ['drive', 'sheets', 'docs', 'slides'].includes(activeTab) && (
              <div className="space-y-4">
                {activeTab === 'docs' && (
                  <div className="p-3.5 rounded-xl bg-white dark:bg-[#0D1525] border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="text-xs font-semibold">Criar novo Google Doc</div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={newDocTitle}
                        onChange={(e) => setNewDocTitle(e.target.value)}
                        placeholder="Título do documento..."
                        className="h-9 px-3 rounded-lg text-xs bg-slate-100 dark:bg-[#070C17] border border-slate-300 dark:border-slate-700"
                      />
                      <input
                        type="text"
                        value={newDocText}
                        onChange={(e) => setNewDocText(e.target.value)}
                        placeholder="Texto inicial (opcional)..."
                        className="h-9 px-3 rounded-lg text-xs bg-slate-100 dark:bg-[#070C17] border border-slate-300 dark:border-slate-700"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={!newDocTitle.trim()}
                      onClick={() =>
                        setPendingConfirm({
                          title: 'Criar documento no Google Docs?',
                          description: `Um novo documento chamado "${newDocTitle.trim()}" será criado na sua conta Google Drive.`,
                          confirmLabel: 'Criar Documento',
                          action: async () => {
                            if (!accessToken) return;
                            await createGoogleDoc(accessToken, newDocTitle.trim(), newDocText);
                            setNewDocTitle('');
                            setNewDocText('');
                            showToast('Documento criado no Google Docs.', 'success');
                            await fetchTabData('docs');
                          },
                        })
                      }
                      className="px-3.5 h-8 rounded-lg text-xs font-semibold nexus-accent-bg text-slate-950 disabled:opacity-40 inline-flex items-center gap-1.5"
                    >
                      <Plus size={14} />
                      Criar no Google Docs
                    </button>
                  </div>
                )}

                {docPreview && (
                  <div className="p-4 rounded-xl bg-white dark:bg-[#0D1525] border nexus-accent-border space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold">{docPreview.title}</h4>
                      <button
                        type="button"
                        onClick={() => setDocPreview(null)}
                        className="text-xs text-slate-400 hover:text-white"
                      >
                        Fechar prévia
                      </button>
                    </div>
                    <pre className="text-xs whitespace-pre-wrap font-sans text-slate-700 dark:text-slate-300 max-h-60 overflow-y-auto">
                      {docPreview.text || '(Documento vazio)'}
                    </pre>
                  </div>
                )}

                {slidesPreview && (
                  <div className="p-4 rounded-xl bg-white dark:bg-[#0D1525] border nexus-accent-border space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-semibold">{slidesPreview.title}</h4>
                      <button
                        type="button"
                        onClick={() => setSlidesPreview(null)}
                        className="text-xs text-slate-400 hover:text-white"
                      >
                        Fechar prévia
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto">
                      {slidesPreview.slides.map((s) => (
                        <div
                          key={s.objectId}
                          className="p-3 rounded-lg bg-slate-100 dark:bg-[#070B13] border border-slate-200 dark:border-slate-800"
                        >
                          <div className="text-[11px] font-semibold nexus-accent-text mb-1">
                            Slide {s.index}
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                            {s.texts.join('\n') || '(Slide sem texto)'}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {driveFiles.length === 0 ? (
                  <div className="p-8 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-xs text-slate-500">
                    Nenhum arquivo encontrado na sua conta Google para este filtro.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {driveFiles.map((file) => {
                      const isSheet = file.mimeType === 'application/vnd.google-apps.spreadsheet';
                      const isDoc = file.mimeType === 'application/vnd.google-apps.document';
                      const isSlides = file.mimeType === 'application/vnd.google-apps.presentation';
                      return (
                        <div
                          key={file.id}
                          className="p-3 rounded-xl bg-white dark:bg-[#0D1525] border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center shrink-0">
                              {isSheet ? (
                                <FileSpreadsheet size={16} className="text-emerald-400" />
                              ) : isDoc ? (
                                <FileText size={16} className="text-sky-400" />
                              ) : isSlides ? (
                                <Presentation size={16} className="text-amber-400" />
                              ) : (
                                <FolderOpen size={16} className="text-slate-400" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-medium truncate">{file.name}</div>
                              <div className="text-[11px] text-slate-500">
                                {file.modifiedTime
                                  ? `Modificado em ${new Date(file.modifiedTime).toLocaleDateString('pt-BR')}`
                                  : file.mimeType}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {isSheet && (
                              <button
                                type="button"
                                onClick={() => void handleOpenSheetInExcel(file)}
                                className="px-2.5 h-8 rounded-lg text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-500 text-white"
                              >
                                Abrir no Excel
                              </button>
                            )}
                            {isDoc && (
                              <button
                                type="button"
                                onClick={() => void handleInspectDoc(file)}
                                className="px-2.5 h-8 rounded-lg text-[11px] font-medium bg-slate-100 dark:bg-white/10"
                              >
                                Ler texto
                              </button>
                            )}
                            {isSlides && (
                              <button
                                type="button"
                                onClick={() => void handleInspectSlides(file)}
                                className="px-2.5 h-8 rounded-lg text-[11px] font-medium bg-slate-100 dark:bg-white/10"
                              >
                                Ver slides
                              </button>
                            )}
                            {file.webViewLink && (
                              <a
                                href={file.webViewLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Abrir ${file.name} no Google`}
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-white/10"
                              >
                                <ExternalLink size={14} />
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* GMAIL */}
            {!loading && activeTab === 'gmail' && (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-white dark:bg-[#0D1525] border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-semibold">Escrever E-mail (Gmail)</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="email"
                      value={mailTo}
                      onChange={(e) => setMailTo(e.target.value)}
                      placeholder="Para (email@exemplo.com)"
                      className="h-9 px-3 rounded-lg text-xs bg-slate-100 dark:bg-[#070C17] border border-slate-300 dark:border-slate-700"
                    />
                    <input
                      type="text"
                      value={mailSubject}
                      onChange={(e) => setMailSubject(e.target.value)}
                      placeholder="Assunto"
                      className="h-9 px-3 rounded-lg text-xs bg-slate-100 dark:bg-[#070C17] border border-slate-300 dark:border-slate-700"
                    />
                  </div>
                  <textarea
                    rows={3}
                    value={mailBody}
                    onChange={(e) => setMailBody(e.target.value)}
                    placeholder="Escreva sua mensagem..."
                    className="w-full p-2.5 rounded-lg text-xs bg-slate-100 dark:bg-[#070C17] border border-slate-300 dark:border-slate-700"
                  />
                  <button
                    type="button"
                    disabled={!mailTo.trim() || !mailSubject.trim() || !mailBody.trim()}
                    onClick={() =>
                      setPendingConfirm({
                        title: 'Enviar e-mail pelo Gmail?',
                        description: `Confirmar o envio do e-mail com assunto "${mailSubject.trim()}" para ${mailTo.trim()}?`,
                        confirmLabel: 'Enviar E-mail',
                        action: async () => {
                          if (!accessToken) return;
                          await sendGmailMessage(
                            accessToken,
                            mailTo.trim(),
                            mailSubject.trim(),
                            mailBody.trim()
                          );
                          setMailTo('');
                          setMailSubject('');
                          setMailBody('');
                          showToast('E-mail enviado via Gmail.', 'success');
                          await fetchTabData('gmail');
                        },
                      })
                    }
                    className="px-3.5 h-8 rounded-lg text-xs font-semibold nexus-accent-bg text-slate-950 disabled:opacity-40 inline-flex items-center gap-1.5"
                  >
                    <Send size={13} />
                    Enviar E-mail
                  </button>
                </div>

                {gmailMessages.length === 0 ? (
                  <div className="p-8 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-xs text-slate-500">
                    Nenhuma mensagem encontrada na sua caixa do Gmail.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {gmailMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className="p-3.5 rounded-xl bg-white dark:bg-[#0D1525] border border-slate-200 dark:border-slate-800 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold truncate">{msg.subject}</span>
                          <span className="text-[10px] text-slate-500 shrink-0">{msg.date}</span>
                        </div>
                        <div className="text-[11px] nexus-accent-text truncate">{msg.from}</div>
                        <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2">
                          {msg.snippet}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* GOOGLE CALENDAR */}
            {!loading && activeTab === 'calendar' && (
              <div className="space-y-4">
                <div className="p-3.5 rounded-xl bg-white dark:bg-[#0D1525] border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-semibold">Novo Evento no Google Calendar</div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      value={newEventTitle}
                      onChange={(e) => setNewEventTitle(e.target.value)}
                      placeholder="Título do evento"
                      className="sm:col-span-2 h-9 px-3 rounded-lg text-xs bg-slate-100 dark:bg-[#070C17] border border-slate-300 dark:border-slate-700"
                    />
                    <input
                      type="date"
                      value={newEventDate}
                      onChange={(e) => setNewEventDate(e.target.value)}
                      className="h-9 px-2.5 rounded-lg text-xs bg-slate-100 dark:bg-[#070C17] border border-slate-300 dark:border-slate-700"
                    />
                    <div className="flex items-center gap-1">
                      <input
                        type="time"
                        value={newEventStart}
                        onChange={(e) => setNewEventStart(e.target.value)}
                        className="w-1/2 h-9 px-1.5 rounded-lg text-xs bg-slate-100 dark:bg-[#070C17] border border-slate-300 dark:border-slate-700"
                      />
                      <input
                        type="time"
                        value={newEventEnd}
                        onChange={(e) => setNewEventEnd(e.target.value)}
                        className="w-1/2 h-9 px-1.5 rounded-lg text-xs bg-slate-100 dark:bg-[#070C17] border border-slate-300 dark:border-slate-700"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={!newEventTitle.trim()}
                    onClick={() =>
                      setPendingConfirm({
                        title: 'Adicionar evento ao Google Calendar?',
                        description: `Criar o evento "${newEventTitle.trim()}" em ${newEventDate} das ${newEventStart} às ${newEventEnd}?`,
                        confirmLabel: 'Criar Evento',
                        action: async () => {
                          if (!accessToken) return;
                          await createCalendarEvent(
                            accessToken,
                            newEventTitle.trim(),
                            newEventDate,
                            newEventStart,
                            newEventEnd
                          );
                          setNewEventTitle('');
                          showToast('Evento criado no Google Calendar.', 'success');
                          await fetchTabData('calendar');
                        },
                      })
                    }
                    className="px-3.5 h-8 rounded-lg text-xs font-semibold nexus-accent-bg text-slate-950 disabled:opacity-40 inline-flex items-center gap-1.5"
                  >
                    <Plus size={14} />
                    Agendar Evento
                  </button>
                </div>

                {calendarEvents.length === 0 ? (
                  <div className="p-8 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-xs text-slate-500">
                    Nenhum evento próximo na sua agenda Google.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {calendarEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="p-3.5 rounded-xl bg-white dark:bg-[#0D1525] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{ev.summary}</div>
                          <div className="text-[11px] text-slate-500">
                            {ev.start ? new Date(ev.start).toLocaleString('pt-BR') : ''}
                            {ev.location ? ` · ${ev.location}` : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Excluir evento ${ev.summary}`}
                          onClick={() =>
                            setPendingConfirm({
                              title: 'Excluir evento do Google Calendar?',
                              description: `Deseja remover permanentemente o evento "${ev.summary}" da sua agenda Google?`,
                              confirmLabel: 'Excluir Evento',
                              danger: true,
                              action: async () => {
                                if (!accessToken) return;
                                await deleteCalendarEvent(accessToken, ev.id);
                                showToast('Evento removido do Google Calendar.', 'info');
                                await fetchTabData('calendar');
                              },
                            })
                          }
                          className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* GOOGLE TASKS */}
            {!loading && activeTab === 'tasks' && (
              <div className="space-y-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newTaskTitle.trim()) return;
                    setPendingConfirm({
                      title: 'Criar tarefa no Google Tasks?',
                      description: `Adicionar "${newTaskTitle.trim()}" à sua lista padrão do Google Tasks?`,
                      confirmLabel: 'Adicionar Tarefa',
                      action: async () => {
                        if (!accessToken) return;
                        await createGoogleTask(accessToken, newTaskTitle.trim());
                        setNewTaskTitle('');
                        showToast('Tarefa adicionada ao Google Tasks.', 'success');
                        await fetchTabData('tasks');
                      },
                    });
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder="Nova tarefa no Google Tasks..."
                    className="flex-1 h-9 px-3 rounded-xl text-xs bg-white dark:bg-[#0D1525] border border-slate-300 dark:border-slate-700"
                  />
                  <button
                    type="submit"
                    disabled={!newTaskTitle.trim()}
                    className="px-3.5 h-9 rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950 disabled:opacity-40"
                  >
                    + Tarefa
                  </button>
                </form>

                {googleTasks.length === 0 ? (
                  <div className="p-8 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-xs text-slate-500">
                    Nenhuma tarefa encontrada na sua lista do Google Tasks.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {googleTasks.map((task) => {
                      const done = task.status === 'completed';
                      return (
                        <div
                          key={task.id}
                          className="p-3 rounded-xl bg-white dark:bg-[#0D1525] border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setPendingConfirm({
                                title: done ? 'Reabrir tarefa?' : 'Concluir tarefa no Google Tasks?',
                                description: `Alterar o status de "${task.title}" no seu Google Tasks?`,
                                confirmLabel: 'Confirmar',
                                action: async () => {
                                  if (!accessToken) return;
                                  await toggleGoogleTask(accessToken, task.id, !done);
                                  await fetchTabData('tasks');
                                },
                              })
                            }
                            className="flex items-center gap-2.5 min-w-0 text-left flex-1"
                          >
                            {done ? (
                              <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
                            ) : (
                              <Circle size={16} className="text-slate-400 shrink-0" />
                            )}
                            <span
                              className={`text-xs truncate ${
                                done ? 'line-through text-slate-500' : ''
                              }`}
                            >
                              {task.title}
                            </span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Excluir tarefa ${task.title}`}
                            onClick={() =>
                              setPendingConfirm({
                                title: 'Excluir tarefa do Google Tasks?',
                                description: `Remover permanentemente "${task.title}"?`,
                                confirmLabel: 'Excluir',
                                danger: true,
                                action: async () => {
                                  if (!accessToken) return;
                                  await deleteGoogleTask(accessToken, task.id);
                                  await fetchTabData('tasks');
                                },
                              })
                            }
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmActionModal
        open={Boolean(pendingConfirm)}
        title={pendingConfirm?.title ?? ''}
        description={pendingConfirm?.description ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel}
        danger={pendingConfirm?.danger}
        busy={confirmBusy}
        onCancel={() => setPendingConfirm(null)}
        onConfirm={() => void executeConfirmedAction()}
      />
    </div>
  );
};
