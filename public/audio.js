/* audio.js — 灵汐大陆声音引擎（v13.0 柔化限流版）
   程序化音效 + 事件旋律 + TTS 中文台词 + 轻量微震动触感，零外部素材。
   升级点：DynamicsCompressor 防削波、低通滤波柔化方波/锯齿波、异常捕获、节点自动断开。 */
'use strict';

const Sfx = (() => {
  let ctx = null;
  let master = null;
  let comp = null;
  let muted = localStorage.getItem('hp_mute') === '1';
  let ttsMuted = localStorage.getItem('hp_tts_mute') === '1';
  let vol = Math.max(0, Math.min(1, Number(localStorage.getItem('hp_vol') ?? 0.85)));

  function ac() {
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -16;
        comp.knee.value = 18;
        comp.ratio.value = 8;
        comp.attack.value = 0.005;
        comp.release.value = 0.14;
        master = ctx.createGain();
        master.gain.value = muted ? 0 : vol;
        comp.connect(master);
        master.connect(ctx.destination);
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    } catch (e) { return null; }
  }

  function vibe(pattern) {
    if (muted || !navigator.vibrate) return;
    try { navigator.vibrate(pattern); } catch (e) {}
  }

  // 单音：自动经低通滤波柔化刺耳谐波，播完自动断开节点
  function tone(freq, dur, opt) {
    const o = opt || {};
    const c = ac();
    if (!c || muted || !comp) return;
    try {
      const t0 = c.currentTime + (o.delay || 0);
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(Math.max(40, freq), t0);
      if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + o.slide), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(Math.min(0.28, o.vol || 0.14), t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      let tail = osc;
      if (osc.type === 'square' || osc.type === 'sawtooth') {
        const lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = o.cutoff || 1600;
        osc.connect(lp);
        tail = lp;
      }
      tail.connect(g);
      g.connect(comp);
      osc.onended = () => { try { osc.disconnect(); tail.disconnect(); g.disconnect(); } catch (e) {} };
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch (e) {}
  }

  // 噪声爆（受击/暴击的冲击感）
  function noise(dur, opt) {
    const o = opt || {};
    const c = ac();
    if (!c || muted || !comp) return;
    try {
      const t0 = c.currentTime + (o.delay || 0);
      const len = Math.max(1, Math.floor(c.sampleRate * dur));
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const g = c.createGain();
      g.gain.setValueAtTime(Math.min(0.26, o.vol || 0.18), t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.freq || 820;
      src.connect(f);
      f.connect(g);
      g.connect(comp);
      src.onended = () => { try { src.disconnect(); f.disconnect(); g.disconnect(); } catch (e) {} };
      src.start(t0);
    } catch (e) {}
  }

  const api = {
    get muted() { return muted; },
    get ttsMuted() { return ttsMuted; },
    get volume() { return vol; },
    setVolume(v) {
      vol = Math.max(0, Math.min(1, Number(v) || 0));
      localStorage.setItem('hp_vol', String(vol));
      if (master) master.gain.value = muted ? 0 : vol;
    },
    toggle() {
      muted = !muted;
      localStorage.setItem('hp_mute', muted ? '1' : '0');
      if (master) master.gain.value = muted ? 0 : vol;
      if (!muted) { ac(); api.tap(); }
      return muted;
    },
    toggleTts() {
      ttsMuted = !ttsMuted;
      localStorage.setItem('hp_tts_mute', ttsMuted ? '1' : '0');
      if (ttsMuted) { try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {} }
      return ttsMuted;
    },
    unlock() { ac(); },

    tap()     { tone(740, 0.055, { type: 'triangle', vol: 0.08 }); },
    feed()    { vibe(18); tone(523, 0.11, { type: 'triangle' }); tone(659, 0.11, { type: 'triangle', delay: 0.09 }); tone(784, 0.24, { type: 'sine', delay: 0.18, vol: 0.18 }); },
    coin()    { tone(988, 0.09, { type: 'triangle', vol: 0.12 }); tone(1319, 0.26, { type: 'sine', delay: 0.08, vol: 0.14 }); },
    heal()    { [392, 494, 587, 784].forEach((f, i) => tone(f, 0.2, { type: 'sine', delay: i * 0.08, vol: 0.13 })); },
    shield()  { tone(330, 0.18, { type: 'triangle', vol: 0.13, slide: 180 }); tone(523, 0.22, { type: 'sine', delay: 0.06, vol: 0.1 }); },
    hit()     { vibe(14); noise(0.12, { vol: 0.18 }); tone(150, 0.11, { type: 'sawtooth', vol: 0.1, slide: -55, cutoff: 700 }); },
    crit()    { vibe([24, 30, 32]); noise(0.18, { vol: 0.22, freq: 1200 }); tone(190, 0.15, { type: 'sawtooth', vol: 0.13, slide: -95, cutoff: 950 }); tone(1319, 0.18, { type: 'triangle', delay: 0.03, vol: 0.1 }); },
    dodge()   { tone(680, 0.16, { type: 'sine', vol: 0.09, slide: 440 }); },
    faint()   { tone(330, 0.28, { type: 'triangle', vol: 0.11, slide: -180 }); },
    levelup() { vibe([20, 40, 28]); [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, { type: 'triangle', delay: i * 0.09, vol: 0.15 })); tone(1319, 0.36, { type: 'sine', delay: 0.36, vol: 0.16 }); },
    evolve()  {
      vibe([30, 40, 30, 40, 60]);
      [392, 440, 494, 523, 587, 659, 784].forEach((f, i) => tone(f, 0.16, { type: 'triangle', delay: i * 0.095, vol: 0.14 }));
      [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.52, { type: 'sine', delay: 0.72 + i * 0.02, vol: 0.11 }));
    },
    victory() {
      [[523, 0], [523, 0.12], [523, 0.24], [659, 0.4], [784, 0.6], [1047, 0.84]].forEach(([f, d]) => tone(f, d > 0.6 ? 0.5 : 0.14, { type: 'triangle', delay: d, vol: 0.12 }));
    },
    defeat()  { [[392, 0], [370, 0.22], [349, 0.44], [311, 0.66]].forEach(([f, d]) => tone(f, 0.28, { type: 'triangle', delay: d, vol: 0.11 })); },

    speak(text) {
      if (muted || ttsMuted || !window.speechSynthesis) return;
      try {
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'zh-CN'; u.rate = 1.0; u.pitch = 1.12; u.volume = Math.min(1, vol);
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
      } catch (e) {}
    }
  };
  return api;
})();

document.addEventListener('pointerdown', () => Sfx.unlock(), { once: true });
