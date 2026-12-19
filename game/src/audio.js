// audio.js — every sound is synthesized with WebAudio; no audio files.
// The engine hum tracks throttle, rings chime, brushes thud, landing sings.

export function createAudio() {
  let ctx = null;
  let engine = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
    return true;
  }

  function tone(freq, seconds, type = 'sine', volume = 0.16, slideTo = null, delay = 0) {
    if (muted || !ensure()) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.05);
  }

  return {
    unlock() {
      ensure();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (engineGain && ctx) {
        engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      }
      return muted;
    },
    engine(throttle, speed, flying) {
      if (!ctx || !engine) return;
      const target = muted || !flying ? 0 : 0.028 + throttle * 0.05;
      engine.frequency.setTargetAtTime(52 + throttle * 68 + speed * 0.22, ctx.currentTime, 0.08);
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
    },
    ring(index) {
      const base = 523 * Math.pow(1.059, index % 8);
      tone(base, 0.34, 'sine', 0.18);
      tone(base * 1.5, 0.42, 'sine', 0.13, null, 0.07);
      tone(base * 2, 0.5, 'triangle', 0.09, null, 0.14);
    },
    nearMiss() {
      tone(880, 0.16, 'triangle', 0.1, 1320);
    },
    brush() {
      tone(120, 0.32, 'square', 0.16, 55);
      tone(64, 0.4, 'sine', 0.22, 38);
    },
    click() {
      tone(660, 0.07, 'triangle', 0.08);
    },
    landed() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.55, 'triangle', 0.15, null, i * 0.13));
    },
    crash() {
      tone(180, 0.8, 'sawtooth', 0.18, 40);
      tone(90, 1.0, 'sine', 0.24, 30, 0.05);
    },
  };
}
