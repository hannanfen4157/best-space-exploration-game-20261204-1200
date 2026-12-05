// Starlight Charter: all sound is synthesized live with Web Audio — no audio files.
// A low engine hum while thrusting, a rising ping while scanning, a chime for a find,
// a chord for a charted world, a thud for an asteroid strike, a soft alarm for low fuel.

export function createAudio() {
  let context = null;
  let master = null;
  let hum = null;
  let humGain = null;
  let muted = false;
  let alarmTimer = null;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
      const oscillator = context.createOscillator();
      oscillator.type = 'sawtooth';
      oscillator.frequency.value = 52;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 240;
      humGain = context.createGain();
      humGain.gain.value = 0;
      oscillator.connect(filter);
      filter.connect(humGain);
      humGain.connect(master);
      oscillator.start();
      hum = oscillator;
      return true;
    } catch {
      return false;
    }
  }

  function blip(frequency, duration, type, volume, slideTo) {
    if (!ensure() || muted) return;
    try {
      const now = context.currentTime;
      const oscillator = context.createOscillator();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, now);
      if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
      const gain = context.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start(now);
      oscillator.stop(now + duration + 0.02);
    } catch {
      // Sound is garnish: a failed blip never stops the game.
    }
  }

  return {
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    setThrust(on) {
      if (!ensure()) return;
      try {
        humGain.gain.setTargetAtTime(on && !muted ? 0.16 : 0, context.currentTime, 0.08);
        hum.frequency.setTargetAtTime(on ? 72 : 52, context.currentTime, 0.1);
      } catch {
        // Ignore.
      }
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() {
      return muted;
    },
    scanTick(progress) {
      blip(620 + progress * 420, 0.09, 'sine', 0.12);
    },
    pickup() {
      blip(880, 0.12, 'sine', 0.16, 1320);
    },
    charted() {
      blip(523, 0.22, 'triangle', 0.2);
      setTimeout(() => blip(659, 0.22, 'triangle', 0.2), 110);
      setTimeout(() => blip(784, 0.34, 'triangle', 0.22), 220);
    },
    hit() {
      blip(140, 0.25, 'square', 0.2, 60);
    },
    win() {
      [523, 659, 784, 1046].forEach((frequency, i) => {
        setTimeout(() => blip(frequency, 0.4, 'triangle', 0.2), i * 130);
      });
    },
    lowFuel() {
      if (alarmTimer) return;
      blip(440, 0.18, 'square', 0.1, 380);
      alarmTimer = setTimeout(() => {
        alarmTimer = null;
      }, 900);
    },
  };
}
