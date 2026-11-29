// src/ui/sound.ts
// Web Audio API synthesiser — no external audio files.
// Sound is OFF by default; all playback requires explicit enablement.

let _ctx: AudioContext | null = null;
let _enabled = false;

// Master gain node — allows instant mute
let _masterGain: GainNode | null = null;

// Drone oscillators for ambient wind
let _droneNodes: Array<OscillatorNode | AudioBufferSourceNode> = [];
let _droneGain: GainNode | null = null;
let _droneLfoGain: GainNode | null = null;

// Rate-limit shovel thuds: at most one per 400 ms
let _lastThud = 0;

function getCtx(): AudioContext {
  if (!_ctx) {
    _ctx = new AudioContext();
    _masterGain = _ctx.createGain();
    _masterGain.gain.value = 0;
    _masterGain.connect(_ctx.destination);
  }
  return _ctx;
}

function getMaster(): GainNode {
  const ctx = getCtx();
  // _masterGain is always set when ctx is created
  return _masterGain ?? ctx.createGain();
}

/** Enable/disable all audio output. Must be called from a user gesture. */
export function setSoundEnabled(enabled: boolean): void {
  _enabled = enabled;
  const ctx = getCtx();
  const master = getMaster();

  if (enabled) {
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    master.gain.setTargetAtTime(0.5, ctx.currentTime, 0.3);
    _startAmbience();
  } else {
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    _stopAmbience();
  }
}

export function isSoundEnabled(): boolean {
  return _enabled;
}

/** Adjust ambient wind intensity based on haunting score (0–100) */
export function setHauntingLevel(score: number): void {
  if (!_enabled || !_ctx || !_droneGain) return;
  const t = score / 100;
  // Drone gain: 0.04 (safe) → 0.14 (cursed)
  const gain = 0.04 + t * 0.10;
  _droneGain.gain.setTargetAtTime(gain, _ctx.currentTime, 1.5);
}

/** Soft shovel thud when a creature appears in the scene */
export function playShovelThud(): void {
  if (!_enabled) return;
  const now = Date.now();
  if (now - _lastThud < 400) return; // rate-limit
  _lastThud = now;

  const ctx = getCtx();
  const master = getMaster();

  // Short noise burst shaped like a thud
  const bufSize = ctx.sampleRate * 0.12; // 120 ms
  const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.18));
  }

  const src = ctx.createBufferSource();
  src.buffer = buf;

  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.frequency.value = 320;
  lpf.Q.value = 0.8;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.55, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14);

  src.connect(lpf);
  lpf.connect(gain);
  gain.connect(master);
  src.start();
}

/** Coffin-creak when the autopsy modal opens */
export function playCreak(): void {
  if (!_enabled) return;
  const ctx = getCtx();
  const master = getMaster();
  const t = ctx.currentTime;

  // Narrow bandpass noise with slow pitch sweep = wooden creak
  const bufSize = ctx.sampleRate * 0.6;
  const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.6));
  }

  const src = ctx.createBufferSource();
  src.buffer = buf;

  const bpf = ctx.createBiquadFilter();
  bpf.type = 'bandpass';
  bpf.frequency.setValueAtTime(600, t);
  bpf.frequency.exponentialRampToValueAtTime(180, t + 0.55);
  bpf.Q.value = 12;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.35, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.6);

  src.connect(bpf);
  bpf.connect(gain);
  gain.connect(master);
  src.start();
}

/** Rising shimmer chord when a ritual is performed */
export function playRitualShimmer(): void {
  if (!_enabled) return;
  const ctx = getCtx();
  const master = getMaster();
  const t = ctx.currentTime;

  // Harmonic series: root + 5th + octave + octave 5th — ascending
  const freqs = [220, 330, 440, 660];
  freqs.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, t + idx * 0.06);
    osc.frequency.exponentialRampToValueAtTime(f * 2, t + idx * 0.06 + 0.8);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t + idx * 0.06);
    gain.gain.linearRampToValueAtTime(0.08, t + idx * 0.06 + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.06 + 1.0);

    osc.connect(gain);
    gain.connect(master);
    osc.start(t + idx * 0.06);
    osc.stop(t + idx * 0.06 + 1.0);
  });
}

// --- Internal: ambient wind drone ---

function _startAmbience(): void {
  if (_droneNodes.length > 0) return; // already running
  const ctx = getCtx();
  const master = getMaster();

  _droneGain = ctx.createGain();
  _droneGain.gain.value = 0.06;
  _droneGain.connect(master);

  // LFO for slow tremolo (wind effect)
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = 0.07; // 0.07 Hz — very slow

  _droneLfoGain = ctx.createGain();
  _droneLfoGain.gain.value = 0.025;

  lfo.connect(_droneLfoGain);
  _droneLfoGain.connect(_droneGain.gain);
  lfo.start();
  _droneNodes.push(lfo);

  // Wind: filtered noise
  const bufSize = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = buf;
  noise.loop = true;

  const hpf = ctx.createBiquadFilter();
  hpf.type = 'highpass';
  hpf.frequency.value = 80;

  const lpf = ctx.createBiquadFilter();
  lpf.type = 'lowpass';
  lpf.frequency.value = 400;

  noise.connect(hpf);
  hpf.connect(lpf);
  lpf.connect(_droneGain);
  noise.start();
  _droneNodes.push(noise);

  // Sub-bass drone at 55 Hz (low A) — barely audible, felt
  const bass = ctx.createOscillator();
  bass.type = 'sine';
  bass.frequency.value = 55;
  const bassGain = ctx.createGain();
  bassGain.gain.value = 0.4;
  bass.connect(bassGain);
  bassGain.connect(_droneGain);
  bass.start();
  _droneNodes.push(bass);
}

function _stopAmbience(): void {
  for (const node of _droneNodes) {
    try {
      node.stop();
    } catch {
      // already stopped
    }
  }
  _droneNodes = [];
  if (_droneGain) {
    _droneGain.disconnect();
    _droneGain = null;
  }
  if (_droneLfoGain) {
    _droneLfoGain.disconnect();
    _droneLfoGain = null;
  }
}
