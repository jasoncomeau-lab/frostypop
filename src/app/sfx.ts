// Tiny synthesised sounds, no audio files. Everything is optional:
// the game works the same with sound off or unavailable.

type Ctx = AudioContext;
let ac: Ctx | null = null;
let enabled = true;
let pourVoice: { src: AudioBufferSourceNode; gain: GainNode } | null = null;

export function setSound(on: boolean) {
  enabled = on;
  if (!on) pourStop();
}

export function soundOn() {
  return enabled;
}

/** Call from a tap: browsers only allow audio after one. */
export function unlockAudio() {
  if (!enabled) return;
  try {
    if (!ac) {
      const C =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ac = new C();
    }
    void ac.resume();
  } catch {
    ac = null;
  }
}

function tone(freq: number, start: number, dur: number, vol: number, type: OscillatorType = 'sine', to?: number) {
  if (!ac || !enabled) return;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, ac.currentTime + start);
  if (to) o.frequency.exponentialRampToValueAtTime(to, ac.currentTime + start + dur);
  g.gain.setValueAtTime(0.0001, ac.currentTime + start);
  g.gain.exponentialRampToValueAtTime(vol, ac.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + start + dur);
  o.connect(g).connect(ac.destination);
  o.start(ac.currentTime + start);
  o.stop(ac.currentTime + start + dur + 0.02);
}

export function pourStart() {
  if (!ac || !enabled || pourVoice) return;
  const len = ac.sampleRate * 1;
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const band = ac.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 700;
  band.Q.value = 0.9;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.09, ac.currentTime + 0.08);
  src.connect(band).connect(gain).connect(ac.destination);
  src.start();
  pourVoice = { src, gain };
}

export function pourStop() {
  if (!ac || !pourVoice) return;
  const { src, gain } = pourVoice;
  gain.gain.cancelScheduledValues(ac.currentTime);
  gain.gain.setValueAtTime(gain.gain.value, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.12);
  src.stop(ac.currentTime + 0.15);
  pourVoice = null;
}

export const tick = () => tone(660, 0, 0.06, 0.08, 'triangle');
export const blip = () => tone(520, 0, 0.09, 0.12, 'triangle', 780);
export const clunk = () => tone(180, 0, 0.12, 0.2, 'triangle', 90);
export const chime = () => {
  tone(880, 0, 0.5, 0.12);
  tone(1320, 0.12, 0.6, 0.1);
  tone(1760, 0.24, 0.7, 0.07);
};
export const pop = () => tone(260, 0, 0.12, 0.22, 'sine', 900);
export const tink = () => tone(1400 + Math.random() * 500, 0, 0.07, 0.07, 'sine');

export function crunch() {
  if (!ac || !enabled) return;
  const len = Math.floor(ac.sampleRate * 0.14);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2;
  const src = ac.createBufferSource();
  src.buffer = buf;
  const band = ac.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 1800;
  band.Q.value = 0.7;
  const gain = ac.createGain();
  gain.gain.value = 0.35;
  src.connect(band).connect(gain).connect(ac.destination);
  src.start();
}
export const nope = () => tone(240, 0, 0.14, 0.08, 'square', 200);

// ---------- music: a soft music-box loop, separate from sound effects ----------

let musicOn = true;
let musicTimer = 0;
let step = 0;
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
const TUNE = [0, 2, 4, 2, 1, 3, 5, 3, 0, 2, 4, 5, 3, 2, 1, -1];

function note(freq: number, dur: number, vol: number) {
  if (!ac) return;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, ac.currentTime);
  g.gain.exponentialRampToValueAtTime(vol, ac.currentTime + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
  o.connect(g).connect(ac.destination);
  o.start();
  o.stop(ac.currentTime + dur + 0.05);
}

function startLoop() {
  if (musicTimer || !ac || !musicOn) return;
  musicTimer = window.setInterval(() => {
    if (document.hidden || !ac || ac.state !== 'running') return;
    const i = TUNE[step % TUNE.length];
    if (i >= 0) note(SCALE[i], 0.5, 0.03);
    if (step % 4 === 0) note(SCALE[TUNE[step % TUNE.length] < 0 ? 0 : TUNE[step % TUNE.length]] / 2, 0.9, 0.02);
    step++;
  }, 360);
}

export function setMusic(on: boolean) {
  musicOn = on;
  if (!on) {
    clearInterval(musicTimer);
    musicTimer = 0;
  } else startLoop();
}

export function musicIsOn() {
  return musicOn;
}

/** Call after a tap; starts the music if it is switched on. */
export function startMusicIfOn() {
  if (!ac) {
    try {
      const C =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ac = new C();
    } catch {
      return;
    }
  }
  void ac.resume();
  startLoop();
}
