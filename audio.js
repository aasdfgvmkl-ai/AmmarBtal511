'use strict';
/* كل الأصوات مولّدة بالكود (أصلية، بلا ملفات). */
const Sound = (() => {
  let ac, master, noise, amb, musicTimer, step = 0;
  const opt = { volume: 70, music: true, sfx: true };
  function unlock() {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    if (!ac) {
      ac = new A(); master = ac.createGain(); master.connect(ac.destination);
      noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== 'running') ac.resume();
    apply();
  }
  function tone(f1, f2, dur, type = 'sine', vol = .2, delay = 0) {
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur);
  }
  function hiss(freq, dur, vol, delay = 0) {
    const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; f.type = 'lowpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + dur);
  }
  const seq = (notes, gap, type = 'triangle') => notes.forEach((f, i) => tone(f, f, gap * 1.8, type, .18, i * gap));
  const FX = {
    menu: () => tone(420, 640, .09, 'triangle', .12),
    select: () => seq([520, 780], .06, 'square'),
    join: () => seq([440, 554, 659], .09),
    start: () => { tone(220, 440, .5, 'sawtooth', .15); hiss(900, .5, .2); },
    count: () => tone(600, 600, .14, 'square', .14),
    shot: () => { hiss(2600, .12, .35); tone(190, 50, .14, 'square', .2); },
    score: () => { seq([880, 1175, 1568], .05, 'square'); hiss(1500, .25, .2); },
    end: () => seq([523, 392, 330], .16),
    win: () => seq([523, 659, 784, 1047, 784, 1047], .12),
    lose: () => seq([392, 370, 330, 262], .2, 'sawtooth')
  };
  function play(n) { if (ac && opt.sfx && FX[n]) FX[n](); }
  function apply() {
    if (!ac) return;
    master.gain.value = opt.volume / 100;
    if (opt.sfx && !amb) {                        // ريح الساحة
      amb = ac.createBufferSource(); amb.buffer = noise; amb.loop = true;
      const f = ac.createBiquadFilter(), g = ac.createGain();
      f.type = 'lowpass'; f.frequency.value = 260; g.gain.value = .07;
      amb.connect(f).connect(g).connect(master); amb.start();
    } else if (!opt.sfx && amb) { amb.stop(); amb = null; }
    if (opt.music && !musicTimer) musicTimer = setInterval(() => {
      if (ac.state !== 'running' || document.hidden) return;
      const bass = [55, 55, 65.4, 49][(step >> 3) & 3];
      if (step % 4 === 0) tone(bass * 2, bass, .35, 'sine', .22);
      if (step % 4 === 2) hiss(1800, .09, .07);
      if (step % 16 === 0) [4, 6].forEach(m => tone(bass * m, bass * m, 3.4, 'triangle', .035));
      step++;
    }, 250);
    if (!opt.music && musicTimer) { clearInterval(musicTimer); musicTimer = null; }
  }
  return { unlock, play, set(o) { Object.assign(opt, o); apply(); } };
})();
