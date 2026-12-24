/**
 * Web Audio API Sound & Ambient Clockwork Music (Phase 16)
 */

class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmInterval = null;
    this.noteIndex = 0;
    // Calm pentatonic music-box melody (Hz)
    this.melody = [261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 293.66, 392.0];
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) {
      this.stopMusic();
    } else {
      this.startMusic();
    }
  }

  playTone(freq, duration, type = "sine", volume = 0.12, slideTo = null) {
    if (this.muted) return;
    this.ensureContext();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration);
  }

  playButtonSound() {
    this.playTone(540, 0.07, "triangle", 0.1, 680);
  }

  playTiltSound() {
    this.playTone(220, 0.09, "square", 0.06, 330);
  }

  playCollisionSound() {
    this.playTone(130, 0.14, "sawtooth", 0.09, 65);
  }

  playVictorySound() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      setTimeout(() => this.playTone(freq, 0.28, "sine", 0.12), i * 100);
    });
  }

  playGameOverSound() {
    this.playTone(240, 0.35, "triangle", 0.12, 110);
  }

  startMusic() {
    if (this.muted || this.bgmInterval) return;
    this.ensureContext();
    this.bgmInterval = setInterval(() => {
      if (this.muted) return;
      const freq = this.melody[this.noteIndex % this.melody.length];
      this.playTone(freq, 0.45, "sine", 0.035);
      this.noteIndex += 1;
    }, 650);
  }

  stopMusic() {
    if (this.bgmInterval) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
  }
}

export const sound = new SoundManager();
