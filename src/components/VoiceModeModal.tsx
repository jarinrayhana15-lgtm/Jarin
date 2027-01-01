import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, X } from 'lucide-react';
import { getLanguageOption } from '../constants/translations';
import { LanguageMode } from '../types/chat';

interface VoiceModeModalProps {
  open: boolean;
  language: LanguageMode;
  voiceName: string;
  onSelectVoice: (voice: string) => void;
  onSendTurn: (spokenText: string) => Promise<string>;
  onSpeakText: (text: string, onEnd: () => void) => void;
  onStopSpeaking: () => void;
  onClose: () => void;
}

type VoiceState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error';

interface RecAlt {
  transcript: string;
}
interface RecRes {
  isFinal: boolean;
  0: RecAlt;
}
interface RecEvt {
  results: ArrayLike<RecRes>;
}
interface RecLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: RecEvt) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type RecCtor = new () => RecLike;

const VOICE_OPTIONS = [
  { id: 'Kore', label: 'Kore (Warm)' },
  { id: 'Zephyr', label: 'Zephyr (Bright)' },
  { id: 'Puck', label: 'Puck (Friendly)' },
  { id: 'Charon', label: 'Charon (Calm)' },
];

export function VoiceModeModal({
  open,
  language,
  voiceName,
  onSelectVoice,
  onSendTurn,
  onSpeakText,
  onStopSpeaking,
  onClose,
}: VoiceModeModalProps) {
  const isBn = language === 'bn';
  const [state, setState] = useState<VoiceState>('idle');
  const [transcript, setTranscript] = useState('');
  const [replyPreview, setReplyPreview] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);

  const openRef = useRef(open);
  const mutedRef = useRef(muted);
  const hadErrorRef = useRef(false);
  const recRef = useRef<RecLike | null>(null);
  const latestTranscriptRef = useRef('');

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const stopListening = useCallback(() => {
    if (recRef.current) {
      try {
        recRef.current.stop();
      } catch {
        // already stopped
      }
      recRef.current = null;
    }
  }, []);

  const startListening = useCallback(() => {
    if (!openRef.current || mutedRef.current) {
      setState('idle');
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: RecCtor;
      webkitSpeechRecognition?: RecCtor;
    };
    const Recognition = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Recognition) {
      setState('error');
      setErrorText(
        isBn
          ? 'এই ব্রাউজারে লাইভ ভয়েস চ্যাট সমর্থিত নয়। অনুগ্রহ করে Chrome ব্যবহার করুন।'
          : 'Live voice mode is not supported in this browser. Please use Chrome or Edge.'
      );
      return;
    }

    stopListening();
    onStopSpeaking();
    hadErrorRef.current = false;
    setErrorText(null);
    latestTranscriptRef.current = '';
    setTranscript('');

    try {
      const rec = new Recognition();
      const langOpt = getLanguageOption(language);
      rec.lang = langOpt.speechLang || navigator.language || 'en-US';
      rec.continuous = false;
      rec.interimResults = true;

      rec.onresult = (event) => {
        let spoken = '';
        for (let i = 0; i < event.results.length; i++) {
          spoken += event.results[i][0].transcript;
        }
        const cleaned = spoken.trim();
        latestTranscriptRef.current = cleaned;
        setTranscript(cleaned);
      };

      rec.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          hadErrorRef.current = true;
          setState('error');
          setErrorText(
            isBn
              ? 'মাইক্রোফোন অনুমতি দিন, তারপর আবার চেষ্টা করুন।'
              : 'Please allow microphone access in your browser to talk with AIVANTA.'
          );
          return;
        }
        if (event.error !== 'no-speech' && event.error !== 'aborted') {
          setState('idle');
        }
      };

      rec.onend = () => {
        recRef.current = null;
        if (hadErrorRef.current) {
          return;
        }
        if (!openRef.current || mutedRef.current) {
          setState('idle');
          return;
        }
        const finalText = latestTranscriptRef.current.trim();
        if (!finalText) {
          setState('idle');
          return;
        }

        setState('thinking');
        void onSendTurn(finalText)
          .then((answer) => {
            if (!openRef.current) return;
            if (!answer.trim()) {
              setState('idle');
              return;
            }
            setReplyPreview(answer.slice(0, 220) + (answer.length > 220 ? '…' : ''));
            setState('speaking');
            onSpeakText(answer, () => {
              if (!openRef.current) return;
              if (!mutedRef.current) {
                startListening();
              } else {
                setState('idle');
              }
            });
          })
          .catch((err) => {
            if (!openRef.current) return;
            hadErrorRef.current = true;
            setState('error');
            setErrorText(
              err instanceof Error ? err.message : 'Could not complete voice reply.'
            );
          });
      };

      recRef.current = rec;
      setState('listening');
      rec.start();
    } catch {
      hadErrorRef.current = true;
      setState('error');
      setErrorText(
        isBn ? 'ভয়েস শুরু করা যায়নি।' : 'Could not start voice recognition.'
      );
    }
  }, [isBn, language, onSendTurn, onSpeakText, onStopSpeaking, stopListening]);

  const startListeningRef = useRef(startListening);
  const stopListeningRef = useRef(stopListening);
  const onStopSpeakingRef = useRef(onStopSpeaking);

  useEffect(() => {
    startListeningRef.current = startListening;
    stopListeningRef.current = stopListening;
    onStopSpeakingRef.current = onStopSpeaking;
  }, [startListening, stopListening, onStopSpeaking]);

  useEffect(() => {
    if (open) {
      hadErrorRef.current = false;
      setReplyPreview('');
      setErrorText(null);
      setMuted(false);
      mutedRef.current = false;
      const timer = setTimeout(() => {
        startListeningRef.current();
      }, 220);
      return () => {
        clearTimeout(timer);
        stopListeningRef.current();
        onStopSpeakingRef.current();
      };
    } else {
      stopListeningRef.current();
      onStopSpeakingRef.current();
      setState('idle');
    }
  }, [open]);

  if (!open) return null;

  const statusText =
    state === 'listening'
      ? isBn
        ? 'শুনছি... কথা বলুন'
        : 'Listening… speak naturally'
      : state === 'thinking'
        ? isBn
          ? 'ভাবছি...'
          : 'Thinking…'
        : state === 'speaking'
          ? isBn
            ? 'AIVANTA বলছে...'
            : 'AIVANTA is speaking…'
          : state === 'error'
            ? errorText || (isBn ? 'সমস্যা হয়েছে' : 'Something went wrong')
            : isBn
              ? 'কথা বলতে নিচের মাইক চাপুন'
              : 'Tap the mic to speak';

  return (
    <div
      className="fixed inset-0 z-50 bg-white flex flex-col justify-between p-6 pb-safe"
      role="dialog"
      aria-modal="true"
      aria-label="AIVANTA Live Voice Mode"
    >
      {/* Top bar */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Volume2 className="h-5 w-5 text-sky-600" />
          <span className="text-base font-bold tracking-tight text-slate-900">
            AIVANTA Voice
          </span>
        </div>

        <select
          value={voiceName}
          onChange={(e) => onSelectVoice(e.target.value)}
          aria-label="Voice"
          className="min-h-[38px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 focus:outline-none focus:border-sky-400 cursor-pointer"
        >
          {VOICE_OPTIONS.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
      </div>

      {/* Center breathing orb & transcript */}
      <div className="flex-1 flex flex-col items-center justify-center text-center px-4">
        <button
          type="button"
          onClick={() => {
            if (state === 'speaking') {
              onStopSpeaking();
              startListening();
            } else if (state === 'listening') {
              stopListening();
            } else {
              setMuted(false);
              mutedRef.current = false;
              startListening();
            }
          }}
          className="relative h-44 w-44 flex items-center justify-center mb-8 cursor-pointer focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sky-200 rounded-full"
          aria-label="Voice orb control"
        >
          <span
            className={`absolute inset-0 rounded-full bg-sky-200/45 transition-transform duration-500 ${
              state === 'speaking'
                ? 'scale-110 opacity-90 animate-pulse'
                : state === 'listening'
                  ? 'scale-105 opacity-75 animate-pulse'
                  : 'scale-95 opacity-40'
            }`}
          />
          <span
            className={`relative h-32 w-32 rounded-full bg-gradient-to-br from-sky-400 via-sky-500 to-sky-700 shadow-lg flex items-center justify-center transition-transform duration-300 ${
              state === 'speaking'
                ? 'scale-105'
                : state === 'thinking'
                  ? 'scale-95 opacity-90'
                  : 'scale-100'
            }`}
          >
            {state === 'listening' ? (
              <Mic className="h-10 w-10 text-white" />
            ) : state === 'speaking' ? (
              <Volume2 className="h-10 w-10 text-white" />
            ) : (
              <span className="text-2xl font-bold text-white tracking-tight">A</span>
            )}
          </span>
        </button>

        <p
          className={`text-lg font-semibold mb-2 ${
            state === 'error' ? 'text-rose-600' : 'text-slate-900'
          } ${isBn ? 'font-[var(--font-bn)]' : ''}`}
        >
          {statusText}
        </p>

        {transcript && (
          <p className={`text-sm text-sky-700 max-w-md mb-2 ${isBn ? 'font-[var(--font-bn)]' : ''}`}>
            “{transcript}”
          </p>
        )}

        {replyPreview && state !== 'listening' && (
          <p className={`text-sm text-slate-500 max-w-md leading-relaxed line-clamp-3 ${isBn ? 'font-[var(--font-bn)]' : ''}`}>
            {replyPreview}
          </p>
        )}
      </div>

      {/* Bottom controls */}
      <div className="flex items-center justify-center gap-6">
        <button
          type="button"
          onClick={() => {
            const nextMuted = !muted;
            setMuted(nextMuted);
            mutedRef.current = nextMuted;
            if (nextMuted) {
              stopListening();
              onStopSpeaking();
              setState('idle');
            } else {
              startListening();
            }
          }}
          className={`h-14 w-14 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
            muted
              ? 'bg-slate-200 text-slate-600 hover:bg-slate-300'
              : 'bg-sky-100 text-sky-700 hover:bg-sky-200'
          }`}
          aria-label={muted ? 'Unmute mic' : 'Mute mic'}
        >
          {muted ? <MicOff className="h-6 w-6" /> : <Mic className="h-6 w-6" />}
        </button>

        <button
          type="button"
          onClick={onClose}
          className="h-14 w-14 rounded-full bg-rose-600 text-white flex items-center justify-center hover:bg-rose-700 transition-colors cursor-pointer shadow-sm"
          aria-label={isBn ? 'ভয়েস মোড বন্ধ করুন' : 'End voice mode'}
        >
          <X className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
}
