// Optional ambient sound, off by default. Mood follows consumer spending growth; rain follows recession weather.
// Everything is generated in the browser with the Web Audio API. There are no audio files.

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let filter: BiquadFilterNode | null = null;
let rainGain: GainNode | null = null;
let thirds: OscillatorNode[] = [];
let running = false;

const ROOT = 110; // A2
const ratio = (semitones: number) => 2 ** (semitones / 12);

export function startAudio(): void {
  if (running) {
    void ctx?.resume();
    return;
  }
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0;
  filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 900;
  filter.connect(master);
  master.connect(ctx.destination);

  // pad: root, third (shifts major/minor with mood), fifth, octave; each doubled and slightly detuned
  const freqs = [1, ratio(3), ratio(7), 2];
  thirds = [];
  freqs.forEach((r, k) => {
    for (const det of [-5, 5]) {
      const o = ctx!.createOscillator();
      o.type = "triangle";
      o.frequency.value = ROOT * r;
      o.detune.value = det;
      const g = ctx!.createGain();
      g.gain.value = k === 3 ? 0.05 : 0.09;
      o.connect(g);
      g.connect(filter!);
      o.start();
      if (k === 1) thirds.push(o);
    }
  });

  // rain: looped noise through a band-pass filter
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  noise.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = "bandpass";
  band.frequency.value = 3000;
  band.Q.value = 0.6;
  rainGain = ctx.createGain();
  rainGain.gain.value = 0;
  noise.connect(band);
  band.connect(rainGain);
  rainGain.connect(master);
  noise.start();

  master.gain.setTargetAtTime(0.35, ctx.currentTime, 1.2);
  running = true;
}

export function stopAudio(): void {
  if (!ctx || !master) return;
  master.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
  const c = ctx;
  window.setTimeout(() => void c.suspend(), 900);
}

/** sentiment 0..1 (low = minor and dull, high = major and bright); gloom 0..1 (rain level) */
export function updateAudio(sentiment: number, gloom: number): void {
  if (!ctx || !filter || !rainGain) return;
  const now = ctx.currentTime;
  filter.frequency.setTargetAtTime(350 + sentiment * 1900, now, 0.6);
  const third = sentiment > 0.45 ? 4 : 3;
  for (const o of thirds) o.frequency.setTargetAtTime(ROOT * ratio(third), now, 0.8);
  rainGain.gain.setTargetAtTime(gloom * 0.11, now, 0.6);
}
