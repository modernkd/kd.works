import { useEffect, useRef, useState } from 'react';

const limit = 15;

function release(stream: MediaStream) {
  stream.getTracks().forEach((track) => track.stop());
}

export function useMessageRecorder(onFile: (file: File) => void) {
  const [phase, setPhase] = useState<'idle' | 'requesting' | 'recording' | 'finishing'>('idle');
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState('');
  const active = useRef<MediaRecorder | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const request = useRef(0);

  useEffect(
    () => () => {
      request.current++;
      window.clearInterval(timer.current);
      const recorder = active.current;
      active.current = null;
      if (recorder) {
        if (recorder.state === 'recording') recorder.stop();
        release(recorder.stream);
      }
    },
    []
  );

  function stop() {
    const recorder = active.current;
    if (recorder?.state !== 'recording') return;
    window.clearInterval(timer.current);
    setPhase('finishing');
    recorder.stop();
    release(recorder.stream);
  }

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError('recordUnavailable');
      return;
    }
    const id = ++request.current;
    setError('');
    setPhase('requesting');
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (id !== request.current) return release(stream);
      const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 48000 });
      active.current = recorder;
      const chunks: Blob[] = [];
      recorder.ondataavailable = ({ data }) => {
        if (data.size) chunks.push(data);
      };
      function finish() {
        if (active.current !== recorder) return false;
        active.current = null;
        window.clearInterval(timer.current);
        release(recorder.stream);
        setPhase('idle');
        return true;
      }
      recorder.onerror = () => {
        if (finish()) setError('recordFailed');
      };
      recorder.onstop = () => {
        if (!finish()) return;
        if (!chunks.length) return setError('recordFailed');
        // Howler infers the format from the data URL without codec parameters.
        const type = (chunks[0].type || recorder.mimeType).split(';')[0];
        const extension = type === 'audio/mp4' ? 'm4a' : type.split('/')[1];
        onFile(new File(chunks, 'message.' + extension, { type }));
      };
      recorder.start();
      setPhase('recording');
      setSeconds(0);
      const started = performance.now();
      timer.current = window.setInterval(() => {
        const elapsed = Math.floor((performance.now() - started) / 1000);
        if (elapsed >= limit) stop();
        else setSeconds(elapsed);
      }, 250);
    } catch (reason) {
      if (stream) release(stream);
      if (id !== request.current) return;
      active.current = null;
      setPhase('idle');
      setError(reason instanceof DOMException && reason.name === 'NotAllowedError' ? 'micDenied' : 'recordFailed');
    }
  }
  return { phase, seconds, limit, error, clearError: () => setError(''), start, stop };
}
