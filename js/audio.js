'use strict';
// --- AUDIO ENGINE (procedural WebAudio, no assets) ---
class AudioEngine {
  constructor() {
    this.ctx = null;
    this.initialized = false;
  }
  init() {
    if (this.initialized) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.initialized = true;
    } catch (e) { this.initialized = false; }
  }
  resume() { if (this.ctx && this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) {} } }
  play(type, vol = 0.3) {
    if (!this.initialized || !this.ctx) return;
    const c = this.ctx;
    const now = c.currentTime;
    const master = c.createGain();
    master.gain.value = vol;
    master.connect(c.destination);

    const noise = (dur, amp = 1) => {
      const buf = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * dur)), c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * amp * (1 - i / data.length);
      const src = c.createBufferSource();
      src.buffer = buf;
      return src;
    };
    const osc = (type) => { const o = c.createOscillator(); o.type = type; return o; };

    switch (type) {
      case 'shoot': {
        const n = noise(0.08);
        const o = osc('sawtooth');
        o.frequency.setValueAtTime(150, now); o.frequency.exponentialRampToValueAtTime(50, now + 0.05);
        n.connect(master); o.connect(master);
        master.gain.setValueAtTime(vol, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        n.start(now); n.stop(now + 0.08); o.start(now); o.stop(now + 0.06);
        break;
      }
      case 'shotgun': {
        const n = noise(0.15, 1.5);
        const o = osc('sawtooth');
        o.frequency.setValueAtTime(100, now); o.frequency.exponentialRampToValueAtTime(30, now + 0.1);
        n.connect(master); o.connect(master);
        master.gain.setValueAtTime(vol * 1.4, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
        n.start(now); n.stop(now + 0.15); o.start(now); o.stop(now + 0.12);
        break;
      }
      case 'sniper': {
        const o = osc('sawtooth');
        o.frequency.setValueAtTime(400, now); o.frequency.exponentialRampToValueAtTime(50, now + 0.2);
        const n = noise(0.2, 0.5);
        n.connect(master); o.connect(master);
        master.gain.setValueAtTime(vol * 1.2, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        n.start(now); n.stop(now + 0.2); o.start(now); o.stop(now + 0.25);
        break;
      }
      case 'crossbow': {
        const o = osc('triangle');
        o.frequency.setValueAtTime(900, now); o.frequency.exponentialRampToValueAtTime(120, now + 0.08);
        master.gain.setValueAtTime(vol * 0.6, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        o.connect(master); o.start(now); o.stop(now + 0.12);
        break;
      }
      case 'rocket': {
        const o = osc('sawtooth');
        o.frequency.setValueAtTime(80, now); o.frequency.exponentialRampToValueAtTime(40, now + 0.3);
        master.gain.setValueAtTime(vol, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        o.connect(master); o.start(now); o.stop(now + 0.35);
        break;
      }
      case 'explosion': {
        const n = noise(0.6, 2);
        const o = osc('sine');
        o.frequency.setValueAtTime(60, now); o.frequency.exponentialRampToValueAtTime(20, now + 0.5);
        n.connect(master); o.connect(master);
        master.gain.setValueAtTime(vol * 2, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
        n.start(now); n.stop(now + 0.6); o.start(now); o.stop(now + 0.5);
        break;
      }
      case 'hit': {
        const o = osc('sine');
        o.frequency.setValueAtTime(800, now); o.frequency.exponentialRampToValueAtTime(200, now + 0.08);
        master.gain.setValueAtTime(vol * 0.4, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        o.connect(master); o.start(now); o.stop(now + 0.1);
        break;
      }
      case 'kill': {
        const o = osc('square');
        o.frequency.setValueAtTime(600, now); o.frequency.setValueAtTime(800, now + 0.1); o.frequency.setValueAtTime(1000, now + 0.2);
        master.gain.setValueAtTime(vol * 0.3, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        o.connect(master); o.start(now); o.stop(now + 0.3);
        break;
      }
      case 'hurt': {
        const o = osc('sawtooth');
        o.frequency.setValueAtTime(200, now); o.frequency.exponentialRampToValueAtTime(80, now + 0.2);
        master.gain.setValueAtTime(vol * 0.5, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        o.connect(master); o.start(now); o.stop(now + 0.25);
        break;
      }
      case 'reload': {
        const o = osc('sine');
        o.frequency.setValueAtTime(300, now); o.frequency.setValueAtTime(600, now + 0.15);
        master.gain.setValueAtTime(vol * 0.2, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        o.connect(master); o.start(now); o.stop(now + 0.2);
        break;
      }
      case 'step': {
        const n = noise(0.05, 0.15);
        n.connect(master);
        master.gain.setValueAtTime(vol * 0.15, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        n.start(now); n.stop(now + 0.05);
        break;
      }
      case 'jump': {
        const o = osc('sine');
        o.frequency.setValueAtTime(200, now); o.frequency.exponentialRampToValueAtTime(400, now + 0.1);
        master.gain.setValueAtTime(vol * 0.15, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        o.connect(master); o.start(now); o.stop(now + 0.12);
        break;
      }
      case 'upgrade': {
        const o = osc('sine');
        o.frequency.setValueAtTime(400, now); o.frequency.setValueAtTime(600, now + 0.1);
        o.frequency.setValueAtTime(800, now + 0.2); o.frequency.setValueAtTime(1000, now + 0.3);
        master.gain.setValueAtTime(vol * 0.3, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        o.connect(master); o.start(now); o.stop(now + 0.4);
        break;
      }
      case 'knife': {
        const o = osc('triangle');
        o.frequency.setValueAtTime(1200, now); o.frequency.exponentialRampToValueAtTime(400, now + 0.05);
        master.gain.setValueAtTime(vol * 0.3, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        o.connect(master); o.start(now); o.stop(now + 0.08);
        break;
      }
      case 'empty': {
        const o = osc('square');
        o.frequency.setValueAtTime(400, now); o.frequency.exponentialRampToValueAtTime(300, now + 0.05);
        master.gain.setValueAtTime(vol * 0.12, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        o.connect(master); o.start(now); o.stop(now + 0.06);
        break;
      }
      case 'plasma': {
        const o = osc('sine');
        o.frequency.setValueAtTime(880, now); o.frequency.exponentialRampToValueAtTime(220, now + 0.16);
        const o2 = osc('triangle');
        o2.frequency.setValueAtTime(440, now); o2.frequency.exponentialRampToValueAtTime(90, now + 0.18);
        o.connect(master); o2.connect(master);
        master.gain.setValueAtTime(vol * 0.55, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        o.start(now); o.stop(now + 0.2); o2.start(now); o2.stop(now + 0.2);
        break;
      }
      case 'minigun': {
        const n = noise(0.05, 1.1);
        const o = osc('sawtooth');
        o.frequency.setValueAtTime(180, now); o.frequency.exponentialRampToValueAtTime(70, now + 0.04);
        n.connect(master); o.connect(master);
        master.gain.setValueAtTime(vol * 0.55, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
        n.start(now); n.stop(now + 0.05); o.start(now); o.stop(now + 0.05);
        break;
      }
      case 'grenade': {
        const n = noise(0.12, 0.8);
        const o = osc('square');
        o.frequency.setValueAtTime(140, now); o.frequency.exponentialRampToValueAtTime(50, now + 0.1);
        n.connect(master); o.connect(master);
        master.gain.setValueAtTime(vol * 0.7, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        n.start(now); n.stop(now + 0.12); o.start(now); o.stop(now + 0.12);
        break;
      }
      case 'rail': {
        const o = osc('sawtooth');
        o.frequency.setValueAtTime(1400, now); o.frequency.exponentialRampToValueAtTime(80, now + 0.28);
        const o2 = osc('sine');
        o2.frequency.setValueAtTime(600, now); o2.frequency.exponentialRampToValueAtTime(120, now + 0.25);
        o.connect(master); o2.connect(master);
        master.gain.setValueAtTime(vol * 0.7, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
        o.start(now); o.stop(now + 0.3); o2.start(now); o2.stop(now + 0.28);
        break;
      }
      case 'flame': {
        const n = noise(0.1, 0.9);
        n.connect(master);
        master.gain.setValueAtTime(vol * 0.35, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        n.start(now); n.stop(now + 0.1);
        break;
      }
      case 'pickup': {
        const o = osc('sine');
        o.frequency.setValueAtTime(520, now); o.frequency.setValueAtTime(780, now + 0.08); o.frequency.setValueAtTime(1040, now + 0.16);
        master.gain.setValueAtTime(vol * 0.28, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        o.connect(master); o.start(now); o.stop(now + 0.22);
        break;
      }
      case 'heal': {
        const o = osc('sine');
        o.frequency.setValueAtTime(360, now); o.frequency.setValueAtTime(540, now + 0.1); o.frequency.setValueAtTime(720, now + 0.2);
        master.gain.setValueAtTime(vol * 0.28, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        o.connect(master); o.start(now); o.stop(now + 0.28);
        break;
      }
      case 'slide': {
        const n = noise(0.22, 0.5);
        n.connect(master);
        master.gain.setValueAtTime(vol * 0.22, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        n.start(now); n.stop(now + 0.22);
        break;
      }
      case 'streak': {
        const o = osc('square');
        o.frequency.setValueAtTime(440, now); o.frequency.setValueAtTime(660, now + 0.08); o.frequency.setValueAtTime(880, now + 0.16); o.frequency.setValueAtTime(1320, now + 0.24);
        master.gain.setValueAtTime(vol * 0.28, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        o.connect(master); o.start(now); o.stop(now + 0.35);
        break;
      }
      case 'bash': {
        const n = noise(0.08, 0.7);
        const o = osc('triangle');
        o.frequency.setValueAtTime(220, now); o.frequency.exponentialRampToValueAtTime(70, now + 0.08);
        n.connect(master); o.connect(master);
        master.gain.setValueAtTime(vol * 0.45, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        n.start(now); n.stop(now + 0.08); o.start(now); o.stop(now + 0.1);
        break;
      }
      case 'land': {
        const n = noise(0.08, 0.4);
        n.connect(master);
        master.gain.setValueAtTime(vol * 0.25, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        n.start(now); n.stop(now + 0.08);
        break;
      }
      case 'heartbeat': {
        const o = osc('sine');
        o.frequency.setValueAtTime(70, now); o.frequency.exponentialRampToValueAtTime(40, now + 0.12);
        master.gain.setValueAtTime(vol * 0.35, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
        o.connect(master); o.start(now); o.stop(now + 0.16);
        break;
      }
      default: {
        const o = osc('sine');
        o.frequency.value = 440;
        master.gain.setValueAtTime(vol * 0.1, now); master.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
        o.connect(master); o.start(now); o.stop(now + 0.1);
      }
    }
  }
}

// --- WEAPON DEFINITIONS (gun-game progression: 9 weapons) ---

// Instantiated here so every module can use the shared audio engine.
const audio = new AudioEngine();
