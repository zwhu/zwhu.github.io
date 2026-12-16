// 原生 Web Audio 8-bit 街机音效合成（新增掀桌大招震爆、实锤激光、撞天花板铁锁声）

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (muted) return null;
    if (!ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) ctx = new AudioCtx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, endFreq, durationSec, type = 'square', gainVal = 0.09, delaySec = 0) {
    const ac = ensure();
    if (!ac) return;
    const now = ac.currentTime + delaySec;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + durationSec);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.01);
  }

  return {
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    select() {
      tone(330, 440, 0.07, 'square', 0.08, 0);
      tone(523, 659, 0.11, 'square', 0.09, 0.06);
    },
    hit() {
      tone(440, 170, 0.06, 'square', 0.09, 0);
      tone(920, 520, 0.04, 'triangle', 0.06, 0);
    },
    perfect() {
      tone(587, 880, 0.055, 'square', 0.10, 0);
      tone(880, 1318, 0.085, 'square', 0.09, 0.04);
    },
    pairBonus() {
      tone(523, 659, 0.055, 'square', 0.09, 0);
      tone(659, 784, 0.055, 'square', 0.09, 0.045);
      tone(1046, 1396, 0.11, 'square', 0.10, 0.09);
    },
    ultBoom() {
      tone(110, 45, 0.30, 'sawtooth', 0.15, 0);
      tone(440, 880, 0.10, 'square', 0.11, 0.02);
      tone(659, 1318, 0.14, 'square', 0.11, 0.10);
      tone(880, 1760, 0.18, 'square', 0.11, 0.18);
    },
    ultLaser() {
      tone(1320, 320, 0.08, 'sawtooth', 0.10, 0);
      tone(880, 1560, 0.05, 'square', 0.08, 0.02);
    },
    ceilingClang() {
      tone(980, 920, 0.06, 'square', 0.10, 0);
      tone(310, 180, 0.14, 'sawtooth', 0.09, 0.04);
    },
    pagerBeep() {
      tone(1180, 1180, 0.05, 'square', 0.08, 0);
      tone(1180, 1180, 0.05, 'square', 0.08, 0.08);
    },
    clash() {
      tone(220, 320, 0.07, 'sawtooth', 0.09, 0);
    },
    whiff() {
      tone(175, 105, 0.09, 'sawtooth', 0.07, 0);
    },
    damage() {
      tone(150, 52, 0.22, 'sawtooth', 0.13, 0);
      tone(110, 44, 0.24, 'square', 0.09, 0.03);
    },
    tierUp() {
      tone(440, 440, 0.055, 'square', 0.08, 0);
      tone(554, 554, 0.055, 'square', 0.08, 0.055);
      tone(659, 784, 0.11, 'square', 0.09, 0.11);
    },
  };
}
