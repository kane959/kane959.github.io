class AudioManager {
  constructor() {
    this.audioContext = null;
    this.enabled = true;
    this.masterVolume = 0.3;
    this.sfxVolume = 0.5;
    this.musicVolume = 0.3;

    this.musicOscillator = null;
    this.musicGain = null;
    this.musicPlaying = false;
    this.musicInterval = null;

    this.sounds = {};
  }

  init() {
    try {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      console.warn('Web Audio API not supported');
      this.enabled = false;
    }
  }

  resume() {
    if (this.audioContext && this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) {
      this.stopMusic();
    }
  }

  playTone(frequency, duration, type = 'square', volume = 0.3) {
    if (!this.enabled || !this.audioContext) return;

    const oscillator = this.audioContext.createOscillator();
    const gainNode = this.audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);

    gainNode.gain.setValueAtTime(volume * this.sfxVolume * this.masterVolume, this.audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + duration);

    oscillator.connect(gainNode);
    gainNode.connect(this.audioContext.destination);

    oscillator.start();
    oscillator.stop(this.audioContext.currentTime + duration);
  }

  playShoot() {
    this.playTone(880, 0.05, 'square', 0.15);
  }

  playEnemyShoot() {
    this.playTone(440, 0.04, 'sawtooth', 0.1);
  }

  playExplosion(size = 'medium') {
    if (!this.enabled || !this.audioContext) return;

    const sizes = {
      small: { duration: 0.2, freq: 150, volume: 0.2 },
      medium: { duration: 0.3, freq: 100, volume: 0.3 },
      large: { duration: 0.5, freq: 60, volume: 0.4 },
      huge: { duration: 0.8, freq: 40, volume: 0.5 },
    };
    const cfg = sizes[size] || sizes.medium;

    const bufferSize = this.audioContext.sampleRate * cfg.duration;
    const buffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = this.audioContext.createBufferSource();
    noise.buffer = buffer;

    const filter = this.audioContext.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cfg.freq, this.audioContext.currentTime);
    filter.frequency.exponentialRampToValueAtTime(20, this.audioContext.currentTime + cfg.duration);

    const gain = this.audioContext.createGain();
    gain.gain.setValueAtTime(cfg.volume * this.sfxVolume * this.masterVolume, this.audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.audioContext.currentTime + cfg.duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.audioContext.destination);

    noise.start();
  }

  playHit() {
    this.playTone(200, 0.1, 'square', 0.2);
  }

  playPickup() {
    if (!this.enabled || !this.audioContext) return;

    const now = this.audioContext.currentTime;
    this.playTone(523, 0.08, 'sine', 0.2);
    setTimeout(() => this.playTone(659, 0.08, 'sine', 0.2), 50);
    setTimeout(() => this.playTone(784, 0.12, 'sine', 0.2), 100);
  }

  playPowerUp() {
    if (!this.enabled || !this.audioContext) return;

    const now = this.audioContext.currentTime;
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        this.playTone(440 + i * 110, 0.1, 'sine', 0.2);
      }, i * 40);
    }
  }

  playUltimate() {
    if (!this.enabled || !this.audioContext) return;

    const now = this.audioContext.currentTime;
    for (let i = 0; i < 8; i++) {
      setTimeout(() => {
        this.playTone(100 + i * 50, 0.15, 'sawtooth', 0.3);
      }, i * 50);
    }
    this.playExplosion('large');
  }

  playBossWarning() {
    if (!this.enabled || !this.audioContext) return;

    for (let i = 0; i < 3; i++) {
      setTimeout(() => {
        this.playTone(200, 0.2, 'sawtooth', 0.4);
      }, i * 300);
    }
  }

  playGameOver() {
    if (!this.enabled || !this.audioContext) return;

    const notes = [392, 349, 330, 294, 262];
    notes.forEach((note, i) => {
      setTimeout(() => {
        this.playTone(note, 0.3, 'sine', 0.3);
      }, i * 150);
    });
  }

  playVictory() {
    if (!this.enabled || !this.audioContext) return;

    const notes = [523, 659, 784, 1047];
    notes.forEach((note, i) => {
      setTimeout(() => {
        this.playTone(note, 0.2, 'sine', 0.3);
      }, i * 100);
    });
  }

  startMusic(theme = 'normal') {
    if (!this.enabled || !this.audioContext) return;

    this.stopMusic();
    this.currentTheme = theme;
    this.musicPlaying = true;

    const themes = {
      normal: {
        notes: [130.81, 164.81, 196, 164.81, 174.61, 220, 196, 164.81],
        bass: [65.41, 65.41, 98, 65.41],
        tempo: 250,
        bassTempo: 1000,
        type: 'triangle',
      },
      forest: {
        notes: [196, 246.94, 293.66, 246.94, 220, 293.66, 261.63, 220],
        bass: [98, 98, 130.81, 98],
        tempo: 280,
        bassTempo: 1120,
        type: 'sine',
      },
      city: {
        notes: [164.81, 196, 246.94, 196, 220, 293.66, 246.94, 196],
        bass: [82.41, 82.41, 110, 82.41],
        tempo: 220,
        bassTempo: 880,
        type: 'triangle',
      },
      space: {
        notes: [130.81, 155.56, 196, 233.08, 196, 155.56, 130.81, 116.54],
        bass: [65.41, 77.78, 65.41, 58.27],
        tempo: 300,
        bassTempo: 1200,
        type: 'sine',
      },
      inferno: {
        notes: [110, 130.81, 146.83, 130.81, 110, 92.5, 110, 130.81],
        bass: [55, 55, 73.42, 55],
        tempo: 200,
        bassTempo: 800,
        type: 'sawtooth',
      },
      boss: {
        notes: [82.41, 82.41, 98, 82.41, 73.42, 87.31, 98, 87.31],
        bass: [41.2, 41.2, 49, 41.2],
        tempo: 180,
        bassTempo: 720,
        type: 'sawtooth',
      },
    };

    const cfg = themes[theme] || themes.normal;
    let noteIndex = 0;
    let bassIndex = 0;

    const playNote = () => {
      if (!this.musicPlaying || this.bossMusicPlaying) return;

      const freq = cfg.notes[noteIndex % cfg.notes.length];
      const osc = this.audioContext.createOscillator();
      const gain = this.audioContext.createGain();

      osc.type = cfg.type;
      osc.frequency.setValueAtTime(freq, this.audioContext.currentTime);

      gain.gain.setValueAtTime(0, this.audioContext.currentTime);
      gain.gain.linearRampToValueAtTime(
        this.musicVolume * this.masterVolume * 0.25,
        this.audioContext.currentTime + 0.05
      );
      gain.gain.linearRampToValueAtTime(0, this.audioContext.currentTime + 0.4);

      osc.connect(gain);
      gain.connect(this.audioContext.destination);

      osc.start();
      osc.stop(this.audioContext.currentTime + 0.45);

      noteIndex++;
    };

    const playBass = () => {
      if (!this.musicPlaying || this.bossMusicPlaying) return;
      const freq = cfg.bass[bassIndex % cfg.bass.length];
      this.playTone(freq, 0.35, 'sine', 0.2);
      bassIndex++;
    };

    this.musicInterval = setInterval(() => {
      if (this.musicPlaying) {
        playNote();
      }
    }, cfg.tempo);

    this.bassInterval = setInterval(() => {
      if (this.musicPlaying) {
        playBass();
      }
    }, cfg.bassTempo);
  }

  startBossMusic() {
    if (!this.enabled || !this.audioContext || this.bossMusicPlaying) return;
    this.bossMusicPlaying = true;

    const notes = [82.41, 82.41, 98, 82.41, 73.42, 87.31, 98, 87.31];
    const bassNotes = [41.2, 41.2, 49, 41.2];
    let noteIndex = 0;
    let bassIndex = 0;

    this.bossMusicInterval = setInterval(() => {
      if (!this.bossMusicPlaying) return;

      const freq = notes[noteIndex % notes.length];
      const osc = this.audioContext.createOscillator();
      const gain = this.audioContext.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, this.audioContext.currentTime);

      gain.gain.setValueAtTime(0, this.audioContext.currentTime);
      gain.gain.linearRampToValueAtTime(
        this.musicVolume * this.masterVolume * 0.35,
        this.audioContext.currentTime + 0.05
      );
      gain.gain.linearRampToValueAtTime(0, this.audioContext.currentTime + 0.35);

      osc.connect(gain);
      gain.connect(this.audioContext.destination);

      osc.start();
      osc.stop(this.audioContext.currentTime + 0.4);

      noteIndex++;
    }, 180);

    this.bossBassInterval = setInterval(() => {
      if (!this.bossMusicPlaying) return;
      this.playTone(bassNotes[bassIndex % bassNotes.length], 0.4, 'sine', 0.25);
      bassIndex++;
    }, 360);
  }

  stopBossMusic() {
    this.bossMusicPlaying = false;
    if (this.bossMusicInterval) {
      clearInterval(this.bossMusicInterval);
      this.bossMusicInterval = null;
    }
    if (this.bossBassInterval) {
      clearInterval(this.bossBassInterval);
      this.bossBassInterval = null;
    }
  }

  stopMusic() {
    this.musicPlaying = false;
    this.stopBossMusic();
    if (this.musicInterval) {
      clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
    if (this.bassInterval) {
      clearInterval(this.bassInterval);
      this.bassInterval = null;
    }
  }

  setMusicVolume(vol) {
    this.musicVolume = Utils.clamp(vol, 0, 1);
  }

  setSfxVolume(vol) {
    this.sfxVolume = Utils.clamp(vol, 0, 1);
  }
}
