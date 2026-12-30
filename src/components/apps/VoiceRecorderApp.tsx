import React, {useEffect, useRef, useState} from 'react';
import {Download, Mic, Square, Trash2} from 'lucide-react';
import {useOS} from '../../context/OSContext';

interface RecordingItem {
  id: string;
  name: string;
  url: string;
  sizeBytes: number;
  durationSec: number;
}

export const VoiceRecorderApp: React.FC = () => {
  const {addDownload, showToast} = useOS();
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [recordings, setRecordings] = useState<RecordingItem[]>([]);
  const [permissionError, setPermissionError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const startTimeRef = useRef<number>(0);

  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 250);
    return () => window.clearInterval(id);
  }, [recording]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const startRecording = async () => {
    setPermissionError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setPermissionError('Seu navegador ou dispositivo não suporta gravação de microfone.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, {type: 'audio/webm'});
        const url = URL.createObjectURL(blob);
        const durationSec = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
        const name = `Gravacao_${new Date().toISOString().slice(11, 19).replace(/:/g, '-')}.webm`;
        setRecordings((prev) => [{id: `rec-${Date.now()}`, name, url, sizeBytes: blob.size, durationSec}, ...prev]);
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        showToast(`Gravação "${name}" pronta.`, 'success');
      };
      startTimeRef.current = Date.now();
      setElapsedSec(0);
      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setPermissionError('Permissão de microfone negada. Autorize o acesso ao microfone para gravar.');
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setRecording(false);
  };

  const downloadRecording = (item: RecordingItem) => {
    const a = document.createElement('a');
    a.href = item.url;
    a.download = item.name;
    a.click();
    addDownload({
      filename: item.name,
      source: 'Gravador de Voz NEXUS',
      mimeType: 'audio/webm',
      sizeBytes: item.sizeBytes,
      status: 'completed',
    });
  };

  return (
    <div className="h-full overflow-y-auto p-5 bg-slate-50 dark:bg-[#070B13] text-slate-900 dark:text-slate-100 space-y-5">
      <div className="p-6 rounded-2xl bg-white dark:bg-[#0D1525] border border-slate-200 dark:border-slate-800 flex flex-col items-center text-center gap-3">
        <div
          className={`w-16 h-16 rounded-2xl flex items-center justify-center border ${
            recording
              ? 'bg-red-500/20 border-red-500/50 text-red-400 animate-pulse'
              : 'nexus-accent-soft nexus-accent-border nexus-accent-text'
          }`}
        >
          <Mic size={28} />
        </div>
        <div className="text-3xl font-bold font-mono">
          {String(Math.floor(elapsedSec / 60)).padStart(2, '0')}:
          {String(elapsedSec % 60).padStart(2, '0')}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs">
          A permissão do microfone só é solicitada quando você toca em Gravar.
        </p>

        {permissionError && (
          <div className="px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs text-amber-300">
            {permissionError}
          </div>
        )}

        {recording ? (
          <button
            type="button"
            onClick={stopRecording}
            className="px-5 h-10 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-500 text-white inline-flex items-center gap-2"
          >
            <Square size={14} />
            Parar Gravação
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void startRecording()}
            className="px-5 h-10 rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950 inline-flex items-center gap-2"
          >
            <Mic size={14} />
            Iniciar Gravação
          </button>
        )}
      </div>

      <div className="space-y-2">
        <div className="text-xs font-semibold">Gravações desta sessão ({recordings.length})</div>
        {recordings.length === 0 ? (
          <div className="p-6 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-800 text-xs text-slate-500">
            Nenhuma gravação realizada ainda.
          </div>
        ) : (
          recordings.map((rec) => (
            <div
              key={rec.id}
              className="p-3 rounded-xl bg-white dark:bg-[#0D1525] border border-slate-200 dark:border-slate-800 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium truncate">
                  {rec.name} ({rec.durationSec}s)
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => downloadRecording(rec)}
                    aria-label={`Baixar ${rec.name}`}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10"
                  >
                    <Download size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setRecordings((prev) => prev.filter((r) => r.id !== rec.id))}
                    aria-label={`Remover ${rec.name}`}
                    className="p-1.5 rounded-lg hover:text-red-400"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
              <audio controls src={rec.url} className="w-full h-8" />
            </div>
          ))
        )}
      </div>
    </div>
  );
};
