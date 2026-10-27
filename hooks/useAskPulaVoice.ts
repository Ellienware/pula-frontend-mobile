import { RecordingPresets, requestRecordingPermissionsAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';

// expo-speech-recognition ships a native module + config plugin, so it can
// only run inside a custom development build (npx expo prebuild / EAS
// Build) — it does NOT work inside the stock Expo Go app from the store.
//
// A plain `import ... from 'expo-speech-recognition'` would execute that
// package's top-level `requireNativeModule("ExpoSpeechRecognition")` call
// the moment this file is evaluated — which throws synchronously if the
// native module isn't linked, crashing the whole PULA AI screen in Expo
// Go rather than degrading gracefully. A guarded `require()` inside a
// try/catch avoids that: if it throws, everything below falls back to
// harmless no-ops and `isSupported` reports false instead of the screen
// crashing.
// eslint-disable-next-line @typescript-eslint/no-var-requires
let speechModule: typeof import('expo-speech-recognition') | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  speechModule = require('expo-speech-recognition');
} catch {
  speechModule = null;
}

const ExpoSpeechRecognitionModule = speechModule?.ExpoSpeechRecognitionModule ?? null;
const isRecognitionAvailableNative = speechModule?.isRecognitionAvailable ?? (() => false);
// Always call *a* hook here (Rules of Hooks) — this is a no-op stand-in
// when the native module never loaded, not a conditional hook call. Typed
// loosely on purpose: the real function's generic is constrained to the
// native module's own event-name union, which isn't worth reproducing here
// just for a fallback that never actually fires.
const useSpeechRecognitionEvent = (speechModule?.useSpeechRecognitionEvent ?? (() => {})) as (
  eventName: string,
  listener: (event: any) => void,
) => void;

export type VoiceState = 'idle' | 'requesting-permission' | 'recording' | 'transcribing' | 'error';

interface UseAskPulaVoiceResult {
  state: VoiceState;
  /** Seconds elapsed in the current recording. */
  durationSeconds: number;
  /** Populated once transcription finishes — the caller puts this in the editable text input. */
  transcript: string | null;
  error: string | null;
  /** False in plain Expo Go — the mic button should say so rather than pretend to work. */
  isSupported: boolean;
  start: () => Promise<void>;
  stop: () => void;
  cancel: () => void;
  reset: () => void;
}

/**
 * Voice input for PULA AI. Recording itself (expo-audio) works in Expo Go.
 * Transcription (expo-speech-recognition) does not — see the file header.
 * The two are deliberately decoupled: if transcription isn't available,
 * `isSupported` is false and the UI should say so up front, rather than
 * recording audio that then goes nowhere.
 */
export function useAskPulaVoice(): UseAskPulaVoiceResult {
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const recorderState = useAudioRecorderState(recorder, 250);

  const [state, setState] = useState<VoiceState>('idle');
  const [transcript, setTranscript] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cancelledRef = useRef(false);

  const isSupported = ExpoSpeechRecognitionModule !== null && isRecognitionAvailableNative();

  useSpeechRecognitionEvent('result', (event) => {
    if (cancelledRef.current) return;
    const best = event.results[0]?.transcript?.trim();
    if (best) {
      setTranscript(best);
      setState('idle');
    }
  });

  useSpeechRecognitionEvent('error', (event) => {
    if (cancelledRef.current) return;
    setError(speechErrorMessage(event.error));
    setState('error');
  });

  useSpeechRecognitionEvent('end', () => {
    if (cancelledRef.current) return;
    // If we reach 'end' without ever getting a 'result' event, the
    // recognizer heard nothing usable — an empty transcription, per the
    // spec's own list of failure modes to handle explicitly.
    setState((prev) => {
      if (prev === 'transcribing') {
        setError("I didn't catch that — please try again or type your message.");
        return 'error';
      }
      return prev;
    });
  });

  const start = useCallback(async () => {
    setError(null);
    setTranscript(null);
    cancelledRef.current = false;

    if (!isSupported) {
      setError('Voice input needs a version of the app built with voice support. Please type your message instead.');
      setState('error');
      return;
    }

    setState('requesting-permission');
    const micPermission = await requestRecordingPermissionsAsync();
    if (!micPermission.granted) {
      setError('Microphone access is needed for voice input. You can allow it in your phone settings.');
      setState('error');
      return;
    }
    // isSupported already confirmed ExpoSpeechRecognitionModule is non-null,
    // but that's a separate variable from TypeScript's point of view — bind
    // it to a local const so the null-check actually narrows the type.
    const speech = ExpoSpeechRecognitionModule;
    if (!speech) {
      setError('Voice input needs a version of the app built with voice support. Please type your message instead.');
      setState('error');
      return;
    }
    const speechPermission = await speech.requestPermissionsAsync();
    if (!speechPermission.granted) {
      setError('Speech recognition access is needed for voice input. You can allow it in your phone settings.');
      setState('error');
      return;
    }

    try {
      await recorder.prepareToRecordAsync();
      recorder.record();
      speech.start({ lang: 'en-ZA', interimResults: false, continuous: false });
      setState('recording');
    } catch {
      setError("Couldn't start recording. Please try again.");
      setState('error');
    }
  }, [isSupported, recorder]);

  const stop = useCallback(() => {
    if (state !== 'recording') return;
    setState('transcribing');
    recorder.stop().catch(() => {
      // Recording-file finalization failing doesn't block transcription —
      // the speech recognizer runs on live audio, not the saved file.
    });
    ExpoSpeechRecognitionModule?.stop();
  }, [recorder, state]);

  const cancel = useCallback(() => {
    cancelledRef.current = true;
    if (state === 'recording' || state === 'transcribing') {
      recorder.stop().catch(() => {});
      ExpoSpeechRecognitionModule?.abort();
    }
    setState('idle');
    setTranscript(null);
    setError(null);
  }, [recorder, state]);

  const reset = useCallback(() => {
    setState('idle');
    setTranscript(null);
    setError(null);
  }, []);

  // Safety net: if the screen unmounts mid-recording, don't leave the mic hot.
  useEffect(() => {
    return () => {
      if (recorderState.isRecording) {
        recorder.stop().catch(() => {});
        ExpoSpeechRecognitionModule?.abort();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    state,
    durationSeconds: Math.round(recorderState.durationMillis / 1000),
    transcript,
    error,
    isSupported,
    start,
    stop,
    cancel,
    reset,
  };
}

function speechErrorMessage(code: string): string {
  switch (code) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Speech recognition access was denied. You can allow it in your phone settings.';
    case 'no-speech':
      return "I didn't catch that — please try again or type your message.";
    case 'network':
      return "Couldn't reach the speech recognition service. Check your connection and try again.";
    case 'audio-capture':
      return "Couldn't access the microphone. Please try again.";
    default:
      return "Voice input didn't work this time — please try again or type your message.";
  }
}
