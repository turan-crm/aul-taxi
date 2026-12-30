let audioCtx: AudioContext | null = null;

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

/**
 * Play a louder, cleaner tone through a DynamicsCompressorNode so smartphone
 * speakers stay loud and clear without clipping.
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
  // Two-phrase loud chime (like a taxi dispatch alert)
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
 * Приятное голосовое приветствие при начале и завершении поездки
 * на казахском или русском языке (в зависимости от выбранного языка).
 */
export function speakTripGreeting(type: 'start' | 'end', lang: 'kk' | 'ru'): void {
  // First play a clear pleasant chime to draw attention
  const ctx = ensureAudioContext();
  if (ctx) {
    const now = ctx.currentTime;
    if (type === 'start') {
      playTone(ctx, 523.25, now, 0.15, 0.7, 'sine');
      playTone(ctx, 659.25, now + 0.14, 0.18, 0.75, 'sine');
      playTone(ctx, 783.99, now + 0.28, 0.26, 0.8, 'sine');
    } else {
      playTone(ctx, 783.99, now, 0.15, 0.7, 'sine');
      playTone(ctx, 659.25, now + 0.14, 0.18, 0.75, 'sine');
      playTone(ctx, 523.25, now + 0.28, 0.28, 0.8, 'sine');
    }
  }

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
    utterance.rate = 0.95;
    utterance.pitch = 1.08;
    utterance.lang = lang === 'kk' ? 'kk-KZ' : 'ru-RU';

    const voices = window.speechSynthesis.getVoices();
    if (voices.length > 0) {
      const targetPrefix = lang === 'kk' ? 'kk' : 'ru';
      const preferred =
        voices.find(
          (v) =>
            v.lang.toLowerCase().startsWith(targetPrefix) &&
            /female|mila|irina|elena|anna|aigul|diana|google/i.test(v.name)
        ) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(targetPrefix)) ||
        (lang === 'kk'
          ? voices.find((v) => v.lang.toLowerCase().startsWith('ru'))
          : undefined);
      if (preferred) {
        utterance.voice = preferred;
      }
    }

    // Small delay so the chime finishes before the voice starts
    window.setTimeout(() => {
      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        // Ignore speech synthesis errors on restricted mobile browsers
      }
    }, 350);
  } catch {
    // Ignore speech synthesis errors
  }
}
