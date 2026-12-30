// Record a clip: saves the moving picture as a video file on this computer. Only the picture itself (the canvas),
// so no menu, and no text or logo either: those lie on top of it. Nothing is sent anywhere.

/** It stops by itself after this long, or the file would fill the memory. */
export const LONGEST_CLIP = 180;
const BITS_PER_PIXEL = 0.14;
const TYPES = ['video/mp4;codecs=avc1.640033', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];

export const canRecord = () => typeof MediaRecorder !== 'undefined' && Boolean(HTMLCanvasElement.prototype.captureStream);

const twoDigits = (n) => String(n).padStart(2, '0');
export const clipTime = (seconds) => `${Math.floor(seconds / 60)}:${twoDigits(Math.floor(seconds % 60))}`;

function save(blob, name) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
}

/** onChange({ on, seconds, saved, failed }): when it starts, every second, and when the file is there. */
export function createClipRecorder({ canvas, getName, onChange }) {
  let recorder = null;
  let ticker = 0;
  let startedAt = 0;
  const seconds = () => (performance.now() - startedAt) / 1000;

  function stop() {
    if (recorder?.state === 'recording') recorder.stop();
  }

  function start() {
    const mimeType = TYPES.find((type) => MediaRecorder.isTypeSupported(type));
    const stream = canvas.captureStream(60);
    const parts = [];
    try {
      recorder = new MediaRecorder(stream, {
        mimeType, videoBitsPerSecond: Math.min(40e6, Math.max(6e6, canvas.width * canvas.height * 60 * BITS_PER_PIXEL)),
      });
      recorder.start(1000);
    } catch {
      recorder = null;
      stream.getTracks().forEach((track) => track.stop());
      onChange({ on: false, failed: true });
      return;
    }
    startedAt = performance.now();
    recorder.ondataavailable = ({ data }) => { if (data.size) parts.push(data); };
    recorder.onerror = stop;
    recorder.onstop = () => {
      clearInterval(ticker);
      stream.getTracks().forEach((track) => track.stop());
      const type = (recorder.mimeType || mimeType || 'video/webm').split(';')[0];
      const length = seconds();
      recorder = null;
      const blob = new Blob(parts, { type });
      const name = `${getName()}.${type === 'video/mp4' ? 'mp4' : 'webm'}`;
      if (blob.size) save(blob, name);
      onChange({ on: false, seconds: length, saved: blob.size ? name : null, failed: !blob.size, blob });
    };
    ticker = setInterval(() => {
      if (seconds() >= LONGEST_CLIP) stop();
      else onChange({ on: true, seconds: seconds() });
    }, 1000);
    onChange({ on: true, seconds: 0 });
  }

  return {
    get on() {
      return Boolean(recorder);
    },
    toggle: () => (recorder ? stop() : start()),
  };
}
