let audioCtx: AudioContext | null = null;
let greetingAudioEl: HTMLAudioElement | null = null;
let audioUnlocked = false;

const GREETING_AUDIO_FILES = {
  start: {
    kk: '/audio/welcome-kk.mp3',
    ru: '/audio/welcome-ru.mp3',
  },
  end: {
    kk: '/audio/thanks-kk.mp3',
    ru: '/audio/thanks-ru.mp3',
  },
} as const;

function ensureAudioContext(): AudioContext | null {
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!audioCtx) audioCtx = new AudioContextClass();
    if (audioCtx.state === 'suspended') void audioCtx.resume();
    return audioCtx;
  } catch {
    return null;
  }
}

function getGreetingAudioElement(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!greetingAudioEl) {
    greetingAudioEl = new Audio();
    greetingAudioEl.preload = 'auto';
  }
  return greetingAudioEl;
}

/**
 * Разблокирует воспроизведение аудио на мобильных браузерах (iOS Safari / Android Chrome)
 * при первом касании/нажатии пользователя.
 */
export function unlockAudioPlayback(): void {
  const ctx = ensureAudioContext();
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume();
  }

  if (audioUnlocked) return;
  const el = getGreetingAudioElement();
  if (!el) return;

  try {
    audioUnlocked = true;
    // Play a tiny silent Data URI WAV to unlock the HTMLAudioElement for future async WebSocket playback
    el.muted = true;
    el.src =
      'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
    const promise = el.play();
    if (promise && typeof promise.then === 'function') {
      void promise
        .then(() => {
          el.pause();
          el.currentTime = 0;
          el.muted = false;
        })
        .catch(() => {
          el.muted = false;
          audioUnlocked = false;
        });
    } else {
      el.muted = false;
    }
  } catch {
    audioUnlocked = false;
  }
}

/**
 * Воспроизведение громкого, чистого сигнала через DynamicsCompressorNode.
 */
function playTone(
  ctx: AudioContext,
  freq: number,
  start: number,
  duration: number,
  volume: number,
  type: OscillatorType = 'triangle'
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const compressor = ctx.createDynamicsCompressor();

  compressor.threshold.setValueAtTime(-12, start);
  compressor.knee.setValueAtTime(12, start);
  compressor.ratio.setValueAtTime(6, start);
  compressor.attack.setValueAtTime(0.005, start);
  compressor.release.setValueAtTime(0.1, start);

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(compressor);
  compressor.connect(ctx.destination);

  osc.start(start);
  osc.stop(start + duration + 0.03);
}

/**
 * Громкий и чёткий звуковой сигнал при поступлении нового заказа водителю.
 */
export function playNewOrderSound(): void {
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playTone(ctx, 880, now, 0.16, 0.9, 'triangle');
  playTone(ctx, 1318.5, now + 0.14, 0.22, 0.95, 'triangle');
  playTone(ctx, 1760, now + 0.34, 0.28, 0.95, 'sine');
}

/**
 * Громкий мягкий сигнал при новом сообщении в чате.
 */
export function playChatMessageSound(): void {
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playTone(ctx, 740, now, 0.14, 0.85, 'triangle');
  playTone(ctx, 1108.7, now + 0.12, 0.22, 0.9, 'sine');
}

/**
 * Громкий сигнал изменения статуса заказа (принят / водитель прибыл).
 */
export function playStatusSound(): void {
  const ctx = ensureAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  playTone(ctx, 587.3, now, 0.14, 0.8, 'triangle');
  playTone(ctx, 880, now + 0.12, 0.22, 0.85, 'sine');
}

/**
 * Запасной синтез речи, если MP3-файл заблокирован или недоступен.
 */
function fallbackSpeechSynthesis(type: 'start' | 'end', lang: 'kk' | 'ru'): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const text =
    type === 'start'
      ? lang === 'kk'
        ? 'Сауран таксиге қош келдіңіз!'
        : 'Добро пожаловать в Сауран такси!'
      : lang === 'kk'
        ? 'Сауран таксиді пайдаланғаныңызға рақмет!'
        : 'Спасибо, что используете Сауран такси!';
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.volume = 1.0;
    utterance.lang = lang === 'kk' ? 'kk-KZ' : 'ru-RU';
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore
  }
}

/**
 * Воспроизводит профессиональную аудиозапись:
 * - start: «Сауран таксиге қош келдіңіз!» / «Добро пожаловать в Сауран такси!»
 * - end:   «Сауран таксиді пайдаланғаныңызға рақмет!» / «Спасибо, что используете Сауран такси!»
 */
export function speakTripGreeting(type: 'start' | 'end', lang: 'kk' | 'ru'): void {
  const src = GREETING_AUDIO_FILES[type][lang];
  const el = getGreetingAudioElement();

  if (!el) {
    fallbackSpeechSynthesis(type, lang);
    return;
  }

  try {
    el.pause();
    el.muted = false;
    el.volume = 1.0;
    el.src = src;
    el.currentTime = 0;

    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // Retry with a fresh Audio instance, else fallback to Web Speech
        try {
          const fresh = new Audio(src);
          fresh.volume = 1.0;
          fresh.play().catch(() => fallbackSpeechSynthesis(type, lang));
        } catch {
          fallbackSpeechSynthesis(type, lang);
        }
      });
    }
  } catch {
    fallbackSpeechSynthesis(type, lang);
  }
}
