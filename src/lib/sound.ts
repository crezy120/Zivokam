let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

export function unlockAudio() {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // Ignore unlock failures
  }
}

/**
 * Loud, high-clarity restaurant order ringtone (double-burst multi-harmonic bell/siren)
 * designed to cut through busy kitchen noise like Zomato/Swiggy partner alerts.
 */
export function playOrderChime() {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    // Master limiter/compressor so we can push loud volume cleanly without distortion
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-6, now);
    compressor.knee.setValueAtTime(12, now);
    compressor.ratio.setValueAtTime(6, now);
    compressor.attack.setValueAtTime(0.003, now);
    compressor.release.setValueAtTime(0.1, now);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.95, now);

    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Three loud ringing bursts (urgent ascending dual-tone restaurant bell)
    const bursts = [0, 0.52, 1.04];
    bursts.forEach((offset) => {
      const notes = [
        { freq: 880, start: 0, dur: 0.14 },    // A5
        { freq: 1174.66, start: 0.12, dur: 0.14 }, // D6
        { freq: 1567.98, start: 0.24, dur: 0.22 }, // G6
      ];

      notes.forEach(({ freq, start, dur }) => {
        const t0 = now + offset + start;

        // Primary bright tone (triangle cuts cleanly through kitchen speakers)
        const osc1 = ctx.createOscillator();
        const g1 = ctx.createGain();
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(freq, t0);
        g1.gain.setValueAtTime(0.001, t0);
        g1.gain.exponentialRampToValueAtTime(0.85, t0 + 0.015);
        g1.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
        osc1.connect(g1);
        g1.connect(compressor);
        osc1.start(t0);
        osc1.stop(t0 + dur + 0.03);

        // Harmonic metallic overtone (square softly filtered via low gain)
        const osc2 = ctx.createOscillator();
        const g2 = ctx.createGain();
        osc2.type = 'square';
        osc2.frequency.setValueAtTime(freq * 1.5, t0);
        g2.gain.setValueAtTime(0.001, t0);
        g2.gain.exponentialRampToValueAtTime(0.28, t0 + 0.012);
        g2.gain.exponentialRampToValueAtTime(0.001, t0 + dur * 0.85);
        osc2.connect(g2);
        g2.connect(compressor);
        osc2.start(t0);
        osc2.stop(t0 + dur + 0.03);
      });
    });

    // Subtle vibration feedback on supported mobile devices
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([220, 100, 220, 100, 320]);
    }
  } catch {
    // Ignore audio errors prior to user gesture
  }
}
