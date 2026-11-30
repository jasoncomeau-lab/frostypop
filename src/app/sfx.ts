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

// ---------- music: ElevenLabs tracks, looped with a soft crossfade ----------
// Falls back to a small synthesised music-box tune if a track can't load
// (first launch with no internet, or a browser that blocks the file).

export type Track = 'main' | 'christmas' | 'halloween';

const MUSIC_VOL = 0.3;
const XFADE = 2.5; // seconds the end of one loop blends into the next start

let musicOn = true;
let style: 'tracks' | 'classic' = 'tracks';
let wantTrack: Track = 'main';
let playing: Track | null = null;
let session = 0;
const buffers = new Map<Track, AudioBuffer>();
const failed = new Set<Track>();
let voices: { src: AudioBufferSourceNode; gain: GainNode }[] = [];

function ensureContext(): boolean {
  if (ac) return true;
  try {
    const C =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ac = new C();
    return true;
  } catch {
    return false;
  }
}

async function loadTrack(name: Track): Promise<AudioBuffer | null> {
  const hit = buffers.get(name);
  if (hit) return hit;
  if (failed.has(name) || !ac) return null;
  try {
    const res = await fetch(`music/theme-${name}.mp3`);
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.arrayBuffer();
    const buf = await new Promise<AudioBuffer>((resolve, reject) =>
      (ac as AudioContext).decodeAudioData(data, resolve, reject),
    );
    buffers.set(name, buf);
    return buf;
  } catch {
    failed.add(name);
    return null;
  }
}

function startVoice(buf: AudioBuffer, at: number, fadeIn: number): number {
  const a = ac as AudioContext;
  const src = a.createBufferSource();
  src.buffer = buf;
  const gain = a.createGain();
  const end = at + buf.duration;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(MUSIC_VOL, at + fadeIn);
  gain.gain.setValueAtTime(MUSIC_VOL, end - XFADE);
  gain.gain.linearRampToValueAtTime(0.0001, end);
  src.connect(gain).connect(a.destination);
  src.start(at);
  src.stop(end + 0.05);
  const voice = { src, gain };
  voices.push(voice);
  src.onended = () => {
    voices = voices.filter((v) => v !== voice);
  };
  return end - XFADE;
}

function fadeOutVoices(seconds: number) {
  if (!ac) return;
  const now = ac.currentTime;
  for (const v of voices) {
    try {
      v.gain.gain.cancelScheduledValues(now);
      v.gain.gain.setValueAtTime(v.gain.gain.value, now);
      v.gain.gain.linearRampToValueAtTime(0.0001, now + seconds);
      v.src.stop(now + seconds + 0.05);
    } catch {
      /* already stopped */
    }
  }
}

function stopMusic(seconds = 0.8) {
  session++;
  playing = null;
  fadeOutVoices(seconds);
  stopBox();
}

async function playTrack(name: Track) {
  if (!musicOn || !ensureContext() || playing === name) return;
  const mine = ++session;
  if (style === 'classic') {
    fadeOutVoices(0.8);
    playing = name;
    startBox();
    return;
  }
  const buf = await loadTrack(name);
  if (mine !== session || !musicOn) return;
  fadeOutVoices(1.2);
  if (!buf) {
    playing = name;
    startBox();
    return;
  }
  stopBox();
  playing = name;
  let next = startVoice(buf, (ac as AudioContext).currentTime + 0.05, 1.5);
  const keepGoing = () => {
    if (mine !== session || !ac) return;
    if (next - ac.currentTime < 4) next = startVoice(buf, Math.max(next, ac.currentTime + 0.05), XFADE);
    window.setTimeout(keepGoing, 1000);
  };
  keepGoing();
}

/** Which theme fits today (the game passes the season). */
export function setMusicTrack(name: Track) {
  wantTrack = name;
  if (musicOn && ac && playing !== null && playing !== name) void playTrack(name);
}

/** Switch between the new themes and the classic music box. */
export function setMusicStyle(next: 'tracks' | 'classic') {
  if (next === style) return;
  style = next;
  if (musicOn && ac && playing !== null) {
    stopMusic(0.6);
    void playTrack(wantTrack);
  }
}

export function setMusic(on: boolean) {
  musicOn = on;
  if (!on) stopMusic();
  else if (ac) void playTrack(wantTrack);
}

export function musicIsOn() {
  return musicOn;
}

/** Call after a tap; starts the music if it is switched on. */
export function startMusicIfOn() {
  if (!musicOn || !ensureContext()) return;
  void (ac as AudioContext).resume();
  if (playing !== wantTrack) void playTrack(wantTrack);
}

// pause everything while the game is in the background
document.addEventListener('visibilitychange', () => {
  if (!ac) return;
  if (document.hidden) void ac.suspend();
  else if (musicOn || enabled) void ac.resume();
});

// ---------- fallback: the original music-box loop ----------

let boxTimer = 0;
let step = 0;
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
const TUNE = [0, 2, 4, 2, 1, 3, 5, 3, 0, 2, 4, 5, 3, 2, 1, -1];

function boxNote(freq: number, dur: number, vol: number) {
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

function startBox() {
  if (boxTimer || !ac) return;
  boxTimer = window.setInterval(() => {
    if (document.hidden || !ac || ac.state !== 'running') return;
    const i = TUNE[step % TUNE.length];
    if (i >= 0) boxNote(SCALE[i], 0.5, 0.03);
    if (step % 4 === 0) boxNote(SCALE[Math.max(0, i)] / 2, 0.9, 0.02);
    step++;
  }, 360);
}

function stopBox() {
  clearInterval(boxTimer);
  boxTimer = 0;
}

/** For tests: what is playing now. */
export function musicState(): { track: Track | null; source: 'file' | 'box' | null } {
  return { track: playing, source: playing ? (boxTimer ? 'box' : 'file') : null };
}
