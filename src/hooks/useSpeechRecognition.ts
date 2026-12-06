import { useCallback, useEffect, useRef, useState } from 'react';
import type { SupportedLanguage } from '../types/chat';
import { LANGUAGE_OPTIONS } from '../utils/languages';

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [altIndex: number]: {
        transcript: string;
      };
    };
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

interface UseSpeechRecognitionOptions {
  language: SupportedLanguage;
  onTranscriptChange: (text: string) => void;
}

export function useSpeechRecognition({
  language,
  onTranscriptChange,
}: UseSpeechRecognitionOptions) {
  const [isSupported, setIsSupported] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const baseTextRef = useRef<string>('');
  const onTranscriptRef = useRef(onTranscriptChange);

  useEffect(() => {
    onTranscriptRef.current = onTranscriptChange;
  }, [onTranscriptChange]);

  useEffect(() => {
    setIsSupported(getSpeechRecognitionConstructor() !== null);
    return () => {
      recognitionRef.current?.abort();
    };
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors if already ended
      }
    }
    setIsListening(false);
  }, []);

  const startListening = useCallback(
    async (currentInputValue: string) => {
      setVoiceError(null);
      const Ctor = getSpeechRecognitionConstructor();
      if (!Ctor) {
        setVoiceError(
          'Speech recognition is not supported in this browser. Try Chrome or Edge for voice input.'
        );
        return;
      }

      // Explicitly request microphone access first so browsers prompt cleanly inside iframes
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          for (const track of stream.getTracks()) {
            track.stop();
          }
        } catch (err) {
          const name = err instanceof DOMException ? err.name : '';
          if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
            setVoiceError(
              'Microphone permission was blocked. Click the lock/site-settings icon in your browser address bar, set Microphone to Allow, and try again.'
            );
          } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
            setVoiceError('No microphone was detected on this device.');
          } else {
            setVoiceError(
              'Could not access the microphone. Please check your browser and device microphone permissions.'
            );
          }
          setIsListening(false);
          return;
        }
      }

      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore
        }
      }

      const recognition = new Ctor();
      recognition.lang = LANGUAGE_OPTIONS[language].speechLocale;
      recognition.continuous = false;
      recognition.interimResults = true;

      baseTextRef.current = currentInputValue.trim();

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceError(null);
      };

      recognition.onresult = (event) => {
        let combined = '';
        for (let i = 0; i < event.results.length; i++) {
          const piece = event.results[i]?.[0]?.transcript ?? '';
          combined += piece;
        }
        const cleaned = combined.trim();
        if (cleaned) {
          const prefix = baseTextRef.current;
          onTranscriptRef.current(prefix ? `${prefix} ${cleaned}` : cleaned);
        }
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceError(
            'Microphone access was denied. Please allow microphone permissions in your browser settings and try again.'
          );
        } else if (event.error === 'no-speech') {
          setVoiceError('No speech detected. Tap the microphone and try speaking clearly.');
        } else if (event.error === 'language-not-supported') {
          setVoiceError(
            `This browser does not have speech recognition installed for ${LANGUAGE_OPTIONS[language].label}.`
          );
        } else if (event.error !== 'aborted') {
          setVoiceError(`Voice recognition error: ${event.error}`);
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
      } catch {
        setIsListening(false);
        setVoiceError('Unable to start microphone capture. Please try again.');
      }
    },
    [language]
  );

  // Stop active listening if user switches language mid-capture
  useEffect(() => {
    if (isListening) {
      stopListening();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  return {
    isSupported,
    isListening,
    voiceError,
    clearVoiceError: () => setVoiceError(null),
    startListening,
    stopListening,
  };
}
