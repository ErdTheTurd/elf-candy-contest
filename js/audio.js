/** Short clay-kitchen sounds, synthesized here. No music files. */

let ctx = null;
let noise = null;
let enabled = true;

function ac() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function noiseBuffer(audio) {
  if (noise) return noise;
  const length = audio.sampleRate * 0.4;
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  noise = buffer;
  return buffer;
}

function tone(audio, { type, from, to, dur, gain, delay = 0 }) {
  const t = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp);
  amp.connect(audio.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function setSound(on) {
  enabled = on;
  if (on) {
    try {
      ac();
    } catch {
      /* autoplay can fail until a gesture */
    }
  }
}

export function unlock() {
  if (!enabled) return;
  try {
    ac();
  } catch {
    /* ignore */
  }
}

export function playBite() {
  if (!enabled) return;
  try {
    const audio = ac();
    tone(audio, { type: 'triangle', from: 340, to: 120, dur: 0.07, gain: 0.06 });
    const src = audio.createBufferSource();
    src.buffer = noiseBuffer(audio);
    const filter = audio.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 900;
    const amp = audio.createGain();
    amp.gain.setValueAtTime(0.05, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.04);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(audio.destination);
    src.start();
    src.stop(audio.currentTime + 0.05);
  } catch {
    /* ignore */
  }
}

export function playPass() {
  if (!enabled) return;
  try {
    tone(ac(), { type: 'sine', from: 520, to: 240, dur: 0.08, gain: 0.035 });
  } catch {
    /* ignore */
  }
}

export function playBurp() {
  if (!enabled) return;
  try {
    const audio = ac();
    const osc = audio.createOscillator();
    const filter = audio.createBiquadFilter();
    const amp = audio.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, audio.currentTime);
    osc.frequency.exponentialRampToValueAtTime(48, audio.currentTime + 0.22);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, audio.currentTime);
    filter.frequency.linearRampToValueAtTime(110, audio.currentTime + 0.22);
    amp.gain.setValueAtTime(0.045, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.24);
    osc.connect(filter);
    filter.connect(amp);
    amp.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + 0.26);
  } catch {
    /* ignore */
  }
}

export function playPop() {
  if (!enabled) return;
  try {
    tone(ac(), { type: 'sine', from: 240, to: 90, dur: 0.09, gain: 0.05 });
  } catch {
    /* ignore */
  }
}

export function playStart() {
  if (!enabled) return;
  try {
    const audio = ac();
    tone(audio, { type: 'triangle', from: 392, to: 392, dur: 0.09, gain: 0.04 });
    tone(audio, { type: 'triangle', from: 523, to: 523, dur: 0.12, gain: 0.04, delay: 0.1 });
  } catch {
    /* ignore */
  }
}

export function playFinish() {
  if (!enabled) return;
  try {
    const audio = ac();
    tone(audio, { type: 'triangle', from: 330, to: 330, dur: 0.12, gain: 0.04 });
    tone(audio, { type: 'triangle', from: 415, to: 415, dur: 0.12, gain: 0.04, delay: 0.12 });
    tone(audio, { type: 'triangle', from: 523, to: 523, dur: 0.18, gain: 0.045, delay: 0.24 });
  } catch {
    /* ignore */
  }
}

export function playTick() {
  if (!enabled) return;
  try {
    tone(ac(), { type: 'square', from: 180, to: 120, dur: 0.04, gain: 0.02 });
  } catch {
    /* ignore */
  }
}
