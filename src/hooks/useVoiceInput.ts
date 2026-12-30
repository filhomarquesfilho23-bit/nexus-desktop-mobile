import {useCallback, useEffect, useRef, useState} from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: {error?: string}) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export interface UseVoiceInputOptions {
  onTranscript: (text: string) => void;
  onError?: (message: string) => void;
}

export function useVoiceInput({onTranscript, onError}: UseVoiceInputOptions) {
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [interimText, setInterimText] = useState('');

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const finalTranscriptRef = useRef('');

  const cleanupStreams = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      cleanupStreams();
    };
  }, [cleanupStreams]);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setListening(false);
  }, []);

  const startListening = useCallback(async () => {
    if (listening || transcribing) {
      stopListening();
      return;
    }

    setInterimText('');
    finalTranscriptRef.current = '';

    // Path 1: Instant browser SpeechRecognition (Chrome / Android Chrome / Edge)
    const SpeechCtor = getSpeechRecognitionCtor();
    if (SpeechCtor) {
      try {
        const rec = new SpeechCtor();
        rec.lang = 'pt-BR';
        rec.interimResults = true;
        rec.continuous = false;
        recognitionRef.current = rec;

        rec.onresult = (ev) => {
          let full = '';
          for (let i = 0; i < ev.results.length; i++) {
            full += ev.results[i][0]?.transcript ?? '';
          }
          finalTranscriptRef.current = full.trim();
          setInterimText(full.trim());
        };

        rec.onerror = (ev) => {
          setListening(false);
          if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
            onError?.('Permissão do microfone negada. Autorize o microfone no navegador para falar.');
          } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
            onError?.('Não foi possível captar o áudio. Tente novamente.');
          }
        };

        rec.onend = () => {
          setListening(false);
          recognitionRef.current = null;
          const captured = finalTranscriptRef.current.trim();
          setInterimText('');
          if (captured) {
            onTranscript(captured);
          }
        };

        setListening(true);
        rec.start();
        return;
      } catch {
        // Fall through to MediaRecorder + Gemini server transcription
      }
    }

    // Path 2: Universal MediaRecorder + server-side Gemini audio transcription
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onError?.('Microfone indisponível neste navegador.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        setListening(false);
        cleanupStreams();
        const blob = new Blob(chunksRef.current, {type: 'audio/webm'});
        if (blob.size < 400) return;

        setTranscribing(true);
        try {
          const form = new FormData();
          form.append('audio', blob, 'comando.webm');
          const res = await fetch('/api/ai/transcribe', {
            method: 'POST',
            body: form,
          });
          const data = (await res.json()) as {transcript?: string; error?: string};
          if (!res.ok || !data.transcript) {
            throw new Error(data.error || 'Não foi possível transcrever o áudio.');
          }
          onTranscript(data.transcript.trim());
        } catch (err) {
          onError?.(err instanceof Error ? err.message : 'Erro ao transcrever comando de voz.');
        } finally {
          setTranscribing(false);
        }
      };

      setListening(true);
      recorder.start();
    } catch {
      cleanupStreams();
      onError?.('Permissão do microfone negada. Autorize o acesso ao microfone para usar comandos de voz.');
    }
  }, [listening, transcribing, stopListening, cleanupStreams, onTranscript, onError]);

  return {
    listening,
    transcribing,
    interimText,
    startListening,
    stopListening,
  };
}

export async function speakAssistantText(text: string): Promise<void> {
  const clean = text.replace(/[*#`_]/g, '').trim().slice(0, 420);
  if (!clean) return;

  try {
    const res = await fetch('/api/ai/tts', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({text: clean}),
    });
    if (res.ok) {
      const data = (await res.json()) as {audioBase64?: string};
      if (data.audioBase64) {
        const audio = new Audio(`data:audio/wav;base64,${data.audioBase64}`);
        await audio.play();
        return;
      }
    }
  } catch {
    // Fallback to browser speechSynthesis below
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = 'pt-BR';
      utter.rate = 1.05;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore audio block
    }
  }
}
