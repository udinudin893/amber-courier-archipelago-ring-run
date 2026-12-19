// Generated WebAudio: engine hum, wind, ring chimes. No audio files.
export function createAudio() {
  let ctx = null, engine = null, engineGain = null, windGain = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(master);
    engine.start();
    // Wind: looping filtered noise.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const wind = ctx.createBufferSource();
    wind.buffer = buffer; wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass'; windFilter.frequency.value = 700;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    wind.connect(windFilter).connect(windGain).connect(master);
    wind.start();
    createAudio.master = master;
  }

  function tone(freq, at, dur, type = 'sine', gain = 0.16) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime + at);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + at + dur);
    osc.connect(g).connect(createAudio.master);
    osc.start(ctx.currentTime + at);
    osc.stop(ctx.currentTime + at + dur + 0.05);
  }

  return {
    start: ensure,
    toggleMute() {
      muted = !muted;
      if (createAudio.master) createAudio.master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    update(plane, flying) {
      if (!ctx) return;
      const t = ctx.currentTime;
      engine.frequency.setTargetAtTime(52 + plane.throttle * 74 + (plane.boosting ? 26 : 0), t, 0.1);
      engineGain.gain.setTargetAtTime(flying ? 0.028 + plane.throttle * 0.03 : 0, t, 0.15);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.09, plane.speed / 1400) : 0, t, 0.2);
    },
    ring() { tone(880, 0, 0.35); tone(1318, 0.09, 0.45); },
    nearMiss() { tone(392, 0, 0.25, 'triangle'); },
    crash() { tone(90, 0, 0.7, 'sawtooth', 0.22); tone(55, 0.05, 0.9, 'square', 0.14); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.13, 0.5)); },
    click() { tone(660, 0, 0.08, 'triangle', 0.08); },
  };
}
