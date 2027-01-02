// made by alienGraphs | 1-tap Camera Visual Cues capture (640x360 JPEG <= 1 FPS for DataChannel)

// ===== CAPTURE CONSTANTS =====
const TARGET_WIDTH = 640;
const TARGET_HEIGHT = 360;
const FRAME_INTERVAL_MS = 1100;
const MAX_BASE64_CHARS = 60_000;
const QUALITY_STEPS = [0.72, 0.56, 0.42];

// ===== CAMERA STREAM HELPERS =====
async function requestCameraStream(facingMode = 'environment') {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('Camera access is not supported in this browser.');
  }
  const preferred = facingMode === 'user' ? 'user' : 'environment';
  const constraints = [
    {
      video: {
        width: { ideal: TARGET_WIDTH },
        height: { ideal: TARGET_HEIGHT },
        facingMode: { exact: preferred },
      },
      audio: false,
    },
    {
      video: {
        width: { ideal: TARGET_WIDTH },
        height: { ideal: TARGET_HEIGHT },
        facingMode: { ideal: preferred },
      },
      audio: false,
    },
    {
      video: {
        width: { ideal: TARGET_WIDTH },
        height: { ideal: TARGET_HEIGHT },
      },
      audio: false,
    },
    { video: true, audio: false },
  ];

  let lastErr = null;
  for (const c of constraints) {
    try {
      return await navigator.mediaDevices.getUserMedia(c);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Could not start camera.');
}

function encodeFrameUnderLimit(canvas) {
  for (const quality of QUALITY_STEPS) {
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) continue;
    const base64 = dataUrl.slice(commaIdx + 1);
    if (base64.length <= MAX_BASE64_CHARS) {
      return base64;
    }
  }
  return null;
}

// ===== PUBLIC CONTROLLER =====
export async function startCameraVisualCues({ facingMode = 'environment', onFrame, onError } = {}) {
  const stream = await requestCameraStream(facingMode);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;

  const canvas = document.createElement('canvas');
  canvas.width = TARGET_WIDTH;
  canvas.height = TARGET_HEIGHT;
  const ctx = canvas.getContext('2d');

  await video.play().catch(() => {});

  let stopped = false;
  let timerId = null;

  function captureOnce() {
    if (stopped || !ctx || video.readyState < 2) return;
    try {
      ctx.drawImage(video, 0, 0, TARGET_WIDTH, TARGET_HEIGHT);
      const base64 = encodeFrameUnderLimit(canvas);
      if (base64 && typeof onFrame === 'function') {
        onFrame(base64);
      }
    } catch (err) {
      if (typeof onError === 'function') {
        onError(err);
      }
    }
  }

  timerId = setInterval(captureOnce, FRAME_INTERVAL_MS);
  setTimeout(captureOnce, 250);

  return {
    stream,
    stop() {
      if (stopped) return;
      stopped = true;
      if (timerId !== null) {
        clearInterval(timerId);
        timerId = null;
      }
      video.pause();
      video.srcObject = null;
      for (const track of stream.getTracks()) {
        track.stop();
      }
    },
  };
}
