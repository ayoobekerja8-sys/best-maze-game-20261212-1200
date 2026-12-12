const BASE_GAIN = 0.22;

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context !== null) return context;
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (Ctor === undefined) return null;
    context = new Ctor();
    master = context.createGain();
    master.gain.value = BASE_GAIN;
    master.connect(context.destination);
    return context;
  }

  function resume() {
    const ctx = ensure();
    if (ctx !== null && ctx.state === 'suspended') void ctx.resume();
  }

  function tone({ freq, endFreq, type = 'sine', dur = 0.16, gain = 0.3, delay = 0, sweep = 'exp' }) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), now);
    if (endFreq !== undefined) {
      if (sweep === 'exp') osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
      else osc.frequency.linearRampToValueAtTime(Math.max(20, endFreq), now + dur);
    }
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(env);
    env.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  function noise({ dur = 0.18, gain = 0.2, delay = 0, freq = 900 }) {
    if (muted) return;
    const ctx = ensure();
    if (ctx === null) return;
    const now = ctx.currentTime + delay;
    const frames = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i += 1) {
      const falloff = 1 - i / frames;
      data[i] = (Math.random() * 2 - 1) * falloff * falloff;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, freq * 0.25), now + dur);
    const env = ctx.createGain();
    env.gain.value = gain;
    source.connect(filter);
    filter.connect(env);
    env.connect(master);
    source.start(now);
  }

  const api = {
    resume,
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    setMuted(value) {
      muted = Boolean(value);
    },
    step() {
      tone({ freq: 620 + Math.random() * 40, endFreq: 520, type: 'triangle', dur: 0.075, gain: 0.09 });
    },
    bump() {
      noise({ dur: 0.16, gain: 0.22, freq: 500 });
      tone({ freq: 150, endFreq: 74, type: 'sine', dur: 0.22, gain: 0.32 });
    },
    pickup() {
      tone({ freq: 880, type: 'sine', dur: 0.12, gain: 0.28 });
      tone({ freq: 1320, type: 'sine', dur: 0.16, gain: 0.22, delay: 0.07 });
    },
    key() {
      tone({ freq: 780, type: 'square', dur: 0.1, gain: 0.16 });
      tone({ freq: 1170, type: 'square', dur: 0.12, gain: 0.14, delay: 0.08 });
      tone({ freq: 1560, type: 'triangle', dur: 0.2, gain: 0.18, delay: 0.16 });
    },
    door() {
      tone({ freq: 300, endFreq: 640, type: 'sawtooth', dur: 0.26, gain: 0.18 });
      tone({ freq: 960, type: 'sine', dur: 0.22, gain: 0.18, delay: 0.2 });
    },
    dash() {
      noise({ dur: 0.26, gain: 0.18, freq: 2400 });
      tone({ freq: 420, endFreq: 940, type: 'sawtooth', dur: 0.2, gain: 0.14 });
    },
    portal() {
      tone({ freq: 340, endFreq: 1420, type: 'sine', dur: 0.34, gain: 0.2 });
      tone({ freq: 510, endFreq: 2040, type: 'triangle', dur: 0.3, gain: 0.12, delay: 0.06 });
    },
    complete() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, index) => {
        tone({ freq, type: 'triangle', dur: 0.24, gain: 0.24, delay: index * 0.11 });
        tone({ freq: freq * 2, type: 'sine', dur: 0.2, gain: 0.08, delay: index * 0.11 + 0.02 });
      });
    },
    dead() {
      tone({ freq: 280, endFreq: 90, type: 'sawtooth', dur: 0.6, gain: 0.24 });
      noise({ dur: 0.4, gain: 0.16, freq: 400 });
    },
    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      notes.forEach((freq, index) => {
        tone({ freq, type: 'triangle', dur: 0.28, gain: 0.22, delay: index * 0.12 });
      });
      tone({ freq: 523.25, type: 'sine', dur: 1.2, gain: 0.18, delay: 0.7 });
    },
    click() {
      tone({ freq: 720, type: 'sine', dur: 0.05, gain: 0.12 });
    },
  };
  return api;
}
