import React, {useRef, useState} from 'react';
import {
  Download,
  FileAudio,
  FolderPlus,
  Loader2,
  Music2,
  Sliders,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import {ROOT_FOLDER_IDS} from '../../data/apps';
import {useOS} from '../../context/OSContext';
import {useOnlineStatus} from '../../hooks/usePWAInstall';
import {formatBytes} from '../../utils/filesystem';

interface GeneratedTrack {
  interactionId: string;
  audioId: string;
  audioUrl: string;
  mimeType: string;
  filename: string;
  sizeBytes: number;
  lyrics: string;
  prompt: string;
  createdAt: number;
}

const PROMPT_SUGGESTIONS = [
  'Trilha ambiente futurista de foco com sintetizadores suaves, piano elétrico e batida eletrônica discreta, 90 segundos',
  'Indie-pop acústico vibrante com violão, baixo melódico e refrão ensolarado',
  'Instrumental lo-fi chillhop noturno com chuva leve, Rhodes suave e percussão calma',
];

export const MusicStudioApp: React.FC = () => {
  const {createFileAction, addDownload, showToast} = useOS();
  const isOnline = useOnlineStatus();

  const [prompt, setPrompt] = useState('');
  const [format, setFormat] = useState<'mp3' | 'wav'>('mp3');
  const [referenceFile, setReferenceFile] = useState<File | null>(null);
  const [editingTrack, setEditingTrack] = useState<GeneratedTrack | null>(null);
  const [tracks, setTracks] = useState<GeneratedTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const refInputRef = useRef<HTMLInputElement | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPrompt = prompt.trim();
    if (!cleanPrompt || loading) return;

    if (!isOnline) {
      setErrorMsg('Sem conexão com a internet. Conecte-se para gerar faixas com o Lyria 4.');
      return;
    }

    setErrorMsg(null);
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append('prompt', cleanPrompt);
      formData.append('format', format);

      if (editingTrack) {
        formData.append('previousInteractionId', editingTrack.interactionId);
      } else if (referenceFile) {
        formData.append('referenceAudio', referenceFile);
      }

      const res = await fetch('/api/music/generate', {
        method: 'POST',
        body: formData,
      });

      const data = (await res.json()) as {
        interactionId?: string;
        audioId?: string;
        audioUrl?: string;
        mimeType?: string;
        filename?: string;
        sizeBytes?: number;
        lyrics?: string;
        error?: string;
      };

      if (!res.ok || !data.audioUrl || !data.interactionId) {
        throw new Error(data.error || 'Falha ao gerar música com o Lyria 4.');
      }

      const newTrack: GeneratedTrack = {
        interactionId: data.interactionId,
        audioId: data.audioId ?? String(Date.now()),
        audioUrl: data.audioUrl,
        mimeType: data.mimeType ?? (format === 'wav' ? 'audio/wav' : 'audio/mpeg'),
        filename: data.filename ?? `nexus_track.${format}`,
        sizeBytes: data.sizeBytes ?? 0,
        lyrics: data.lyrics ?? '',
        prompt: cleanPrompt,
        createdAt: Date.now(),
      };

      setTracks((prev) => [newTrack, ...prev]);
      setPrompt('');
      setEditingTrack(null);
      setReferenceFile(null);
      showToast('Faixa musical gerada com sucesso.', 'success');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro inesperado ao gerar áudio.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToSystem = (track: GeneratedTrack) => {
    createFileAction(ROOT_FOLDER_IDS.MUSIC, track.filename, 'audio', {
      mediaUrl: track.audioUrl,
      mimeType: track.mimeType,
      sizeBytes: track.sizeBytes,
    });
    addDownload({
      filename: track.filename,
      source: 'Estúdio Musical IA (Lyria 4)',
      mimeType: track.mimeType,
      sizeBytes: track.sizeBytes,
      status: 'completed',
      url: track.audioUrl,
    });
    showToast(`"${track.filename}" salvo em Músicas e Downloads.`, 'success');
  };

  return (
    <div className="flex-1 overflow-y-auto nexus-scroll p-4 sm:p-6 space-y-5">
      {/* Studio Composer */}
      <form
        onSubmit={(e) => void handleGenerate(e)}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1322] p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center nexus-accent-text shrink-0">
              <Music2 size={19} />
            </div>
            <div>
              <h3 className="text-base font-display font-semibold">
                {editingTrack ? 'Editar Faixa Existente' : 'Estúdio Musical IA'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Geração de músicas completas, saída MP3 ou WAV e edição de trechos com Lyria 4.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setFormat('mp3')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                format === 'mp3'
                  ? 'nexus-accent-bg text-slate-950'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              MP3
            </button>
            <button
              type="button"
              onClick={() => setFormat('wav')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                format === 'wav'
                  ? 'nexus-accent-bg text-slate-950'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              WAV
            </button>
          </div>
        </div>

        {editingTrack && (
          <div className="px-3.5 py-2.5 rounded-xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-between gap-2 text-xs">
            <span className="truncate">
              Editando: <strong>{editingTrack.filename}</strong> (ex: &ldquo;Entre 0:30 e 0:45,
              troque o teclado por guitarra elétrica&rdquo;)
            </span>
            <button
              type="button"
              onClick={() => setEditingTrack(null)}
              aria-label="Cancelar edição da faixa"
              className="p-1 rounded-md hover:bg-white/10 shrink-0"
            >
              <X size={14} />
            </button>
          </div>
        )}

        <label className="block">
          <span className="sr-only">Descrição da música ou instrução de edição</span>
          <textarea
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            disabled={loading}
            placeholder={
              editingTrack
                ? 'Descreva a alteração desejada na faixa (instrumento, trecho M:SS-M:SS, letra ou extensão)...'
                : 'Descreva o gênero, instrumentos, clima, andamento e duração desejada...'
            }
            className="w-full p-3.5 rounded-xl text-sm bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-400 resize-none"
          />
        </label>

        {!editingTrack && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => refInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
              >
                <Upload size={14} className="nexus-accent-text" />
                Referência Instrumental (opcional)
              </button>
              <input
                ref={refInputRef}
                type="file"
                accept="audio/mpeg,audio/wav,.mp3,.wav"
                onChange={(e) => setReferenceFile(e.target.files?.[0] ?? null)}
                className="hidden"
                aria-label="Enviar áudio instrumental de referência"
              />
              {referenceFile && (
                <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <FileAudio size={14} className="nexus-accent-text" />
                  <span className="max-w-[160px] truncate">{referenceFile.name}</span>
                  <button
                    type="button"
                    onClick={() => setReferenceFile(null)}
                    aria-label="Remover referência instrumental"
                    className="p-0.5 hover:text-red-500"
                  >
                    <X size={13} />
                  </button>
                </span>
              )}
            </div>

            <button
              type="submit"
              disabled={loading || !prompt.trim()}
              className="inline-flex items-center gap-2 px-5 h-10 rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950 disabled:opacity-45 whitespace-nowrap"
            >
              {loading ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  Compondo áudio...
                </>
              ) : (
                <>
                  <Music2 size={15} />
                  Gerar Música
                </>
              )}
            </button>
          </div>
        )}

        {editingTrack && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={loading || !prompt.trim()}
              className="inline-flex items-center gap-2 px-5 h-10 rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950 disabled:opacity-45 whitespace-nowrap"
            >
              {loading ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  Aplicando edição...
                </>
              ) : (
                <>
                  <Sliders size={15} />
                  Aplicar Edição
                </>
              )}
            </button>
          </div>
        )}

        {!isOnline && (
          <div className="flex items-center gap-2 text-xs text-amber-500">
            <WifiOff size={14} />
            <span>Você está offline. A geração de músicas requer conexão ativa.</span>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="p-3 rounded-xl text-xs bg-red-500/15 border border-red-500/25 text-red-600 dark:text-red-300 leading-relaxed"
          >
            {errorMsg}
          </div>
        )}
      </form>

      {/* Starter Ideas */}
      {tracks.length === 0 && (
        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Sugestões rápidas de composição
          </h4>
          <div className="grid grid-cols-1 gap-2">
            {PROMPT_SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setPrompt(s)}
                className="p-3 rounded-xl text-left text-xs bg-white dark:bg-[#0C1322] border border-slate-200 dark:border-slate-800 hover:border-sky-500/40 transition-colors"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Generated Tracks Library */}
      {tracks.length > 0 && (
        <div className="space-y-3">
          <h4 className="text-sm font-display font-semibold">Faixas Geradas na Sessão</h4>
          {tracks.map((track) => (
            <article
              key={track.audioId}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1322] p-4 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">{track.filename}</div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                    {track.prompt}
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-1">
                    {track.mimeType} · {formatBytes(track.sizeBytes)}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setEditingTrack(track)}
                    className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
                  >
                    <Sliders size={13} className="nexus-accent-text" />
                    Editar
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSaveToSystem(track)}
                    className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
                  >
                    <FolderPlus size={13} className="nexus-accent-text" />
                    Salvar em Músicas
                  </button>
                  <a
                    href={track.audioUrl}
                    download={track.filename}
                    className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-semibold nexus-accent-bg text-slate-950"
                  >
                    <Download size={13} />
                    Baixar
                  </a>
                </div>
              </div>

              <audio controls src={track.audioUrl} className="w-full h-10" />

              {track.lyrics && (
                <details className="text-xs text-slate-600 dark:text-slate-300">
                  <summary className="cursor-pointer font-medium hover:text-sky-500">
                    Ver letra / notas da composição
                  </summary>
                  <pre className="mt-2 p-3 rounded-xl bg-slate-100 dark:bg-[#060A13] whitespace-pre-wrap font-sans text-xs leading-relaxed">
                    {track.lyrics}
                  </pre>
                </details>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
