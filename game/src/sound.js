// Sound, synthesised live with WebAudio: no audio files, nothing fetched. A kick thump,
// a referee's whistle, a short cheer when the ball crosses the line, and a low groan when
// the Herons score. Silent until the first user gesture creates the context.

export function createSound() {
  let context = null;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }

  function tone(frequency, duration, type, gainValue, when = 0) {
    const audio = ensure();
    if (audio === null) return;
    const start = audio.currentTime + when;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    gain.gain.setValueAtTime(gainValue, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.05);
  }

  function noise(duration, gainValue, lowpass) {
    const audio = ensure();
    if (audio === null) return;
    const start = audio.currentTime;
    const length = Math.floor(audio.sampleRate * duration);
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(gainValue, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start(start);
  }

  return {
    /** Called on the first gesture so later sounds are allowed to play. */
    unlock() {
      ensure();
    },
    kick() {
      tone(140, 0.09, 'sine', 0.25);
      tone(70, 0.12, 'triangle', 0.2);
    },
    whistle(times = 1) {
      for (let index = 0; index < times; index += 1) {
        tone(2350, 0.16, 'square', 0.08, index * 0.22);
        tone(2450, 0.16, 'square', 0.06, index * 0.22);
      }
    },
    cheer() {
      noise(1.4, 0.3, 1400);
      tone(523, 0.5, 'triangle', 0.12);
      tone(659, 0.5, 'triangle', 0.12, 0.08);
      tone(784, 0.7, 'triangle', 0.14, 0.16);
    },
    groan() {
      noise(0.9, 0.16, 700);
      tone(220, 0.6, 'sawtooth', 0.05);
    },
    save() {
      tone(880, 0.1, 'triangle', 0.12);
      tone(1174, 0.14, 'triangle', 0.12, 0.07);
    },
  };
}
