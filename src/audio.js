class AudioManager {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.volume = 0.5;
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.masterGain = this.ctx.createGain();
    this.masterGain.connect(this.ctx.destination);
    this.masterGain.gain.value = this.volume;
    
    this.initialized = true;
    
    // Resume context on user interaction (handled by browser policy)
    if (this.ctx.state === 'suspended') {
      const resume = () => {
        this.ctx.resume();
        window.removeEventListener('click', resume);
        window.removeEventListener('keydown', resume);
      };
      window.addEventListener('click', resume);
      window.addEventListener('keydown', resume);
    }
  }

  setVolume(vol) {
    this.volume = clamp(vol, 0, 1);
    if (this.masterGain) this.masterGain.gain.value = this.volume;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
  }

  play(name) {
    if (!this.enabled || !this.initialized) return;
    if (name === 'shoot') this.beep(560, 'square', 0.05);
    if (name === 'impact') this.beep(140, 'sine', 0.1);
    if (name === 'build') this.beep(320, 'triangle', 0.08);
    if (name === 'upgrade') this.chime([500, 620, 760], 0.06);
    if (name === 'sell') this.beep(260, 'sawtooth', 0.1);
    if (name === 'wave_clear') this.chime([450, 580, 740], 0.08);
    if (name === 'game_over') this.chime([240, 160, 120], 0.12);
    if (name === 'error') this.beep(220, 'sawtooth', 0.2);
  }

  // Fallback / Synth sound for UI if needed
  beep(freq = 440, type = 'sine', duration = 0.1) {
    if (!this.enabled || !this.initialized) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    
    osc.type = type;
    osc.frequency.value = freq;
    
    gain.gain.setValueAtTime(0.1 * this.volume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + duration);
    
    osc.connect(gain);
    gain.connect(this.masterGain);
    
    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }

  chime(notes = [], duration = 0.08) {
    notes.forEach((n, i) => {
      const delay = i * duration;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = n;
      gain.gain.setValueAtTime(0.08 * this.volume, this.ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + delay + duration);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(this.ctx.currentTime + delay);
      osc.stop(this.ctx.currentTime + delay + duration);
    });
  }
}

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

export const audioManager = new AudioManager();
