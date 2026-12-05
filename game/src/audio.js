// The survey's sound, all synthesized in the browser's own WebAudio: drive pings, scan
// trills, relay chords, hull thuds and the storm's low rumble. Nothing is loaded; every
// tone is an oscillator started on demand. Created on the launch keypress, silent if the
// browser refuses audio.

export function createAudio() {
  let ctx = null;
  const master = { gain: null };
  let rumbleNode = null;

  function ready() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master.gain = ctx.createGain();
      master.gain.gain.value = 0.16;
      master.gain.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function resume() {
    if (ready() && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  /** One tone: a shaped sine/triangle blip. */
  function tone(freq, dur, { type = 'sine', vol = 1, slide = 0, delay = 0 } = {}) {
    if (!ready()) return;
    try {
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(g);
      g.connect(master.gain);
      osc.start(t0);
      osc.stop(t0 + dur + 0.05);
    } catch {
      // Audio must never take the game down with it.
    }
  }

  return {
    resume,
    launch() { tone(160, 0.5, { type: 'triangle', slide: 220, vol: 0.8 }); tone(420, 0.35, { delay: 0.12, vol: 0.5 }); },
    contact() { tone(660, 0.14, { vol: 0.7 }); tone(880, 0.18, { delay: 0.1, vol: 0.7 }); },
    scanTick() { tone(980, 0.05, { vol: 0.35 }); },
    scanDone() { tone(520, 0.16, { vol: 0.8 }); tone(780, 0.2, { delay: 0.1, vol: 0.8 }); tone(1040, 0.3, { delay: 0.22, vol: 0.6 }); },
    relay() { [220, 330, 440, 660].forEach((f, i) => tone(f, 0.4, { type: 'triangle', delay: i * 0.09, vol: 0.6 })); },
    gate() { [330, 495, 660, 880, 1320].forEach((f, i) => tone(f, 0.7, { delay: i * 0.11, vol: 0.55 })); },
    crash() { tone(90, 0.3, { type: 'sawtooth', vol: 0.9, slide: -40 }); },
    warn() { tone(310, 0.22, { vol: 0.6 }); tone(310, 0.22, { delay: 0.3, vol: 0.6 }); },
    lose() { [440, 330, 247, 165].forEach((f, i) => tone(f, 0.5, { type: 'triangle', delay: i * 0.2, vol: 0.7 })); },
    win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.6, { delay: i * 0.13, vol: 0.6 })); },
    rumble(on) {
      if (!ready()) return;
      try {
        if (on && !rumbleNode) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.value = 42;
          g.gain.value = 0.05;
          osc.connect(g);
          g.connect(master.gain);
          osc.start();
          rumbleNode = { osc, g };
        } else if (!on && rumbleNode) {
          rumbleNode.g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.4);
          const node = rumbleNode;
          setTimeout(() => { try { node.osc.stop(); } catch { /* already gone */ } }, 600);
          rumbleNode = null;
        }
      } catch {
        rumbleNode = null;
      }
    },
  };
}
