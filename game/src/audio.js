// The quieting sound: a soft two-voice pad through a low-pass filter, started on the
// player's first press (browsers require a gesture) and faded by the world's quiet curve
// until it is barely there. A settled ring answers with one low, warm chime. There is no
// music loop to loop and nothing ever gets louder: the whole arc is toward silence.

export function createAudio() {
  let context = null;
  let master = null;
  let filter = null;

  function start() {
    if (context !== null) {
      context.resume();
      return;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    context = new AudioCtor();
    filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.4;
    master = context.createGain();
    master.gain.value = 0.0;
    filter.connect(master);
    master.connect(context.destination);
    // Two detuned sine voices a fifth apart, swelling in over a few seconds.
    for (const [frequency, gain] of [[110, 0.5], [164.81, 0.32], [220, 0.16]]) {
      const voice = context.createOscillator();
      voice.type = 'sine';
      voice.frequency.value = frequency;
      const voiceGain = context.createGain();
      voiceGain.gain.value = gain;
      voice.connect(voiceGain);
      voiceGain.connect(filter);
      voice.start();
    }
    master.gain.linearRampToValueAtTime(0.12, context.currentTime + 3);
  }

  /** quiet runs 0 (dusk) to 1 (near dark): the pad sinks and the filter closes with it. */
  function setQuiet(quiet) {
    if (context === null) return;
    const level = 0.12 * (1 - quiet * 0.92);
    master.gain.setTargetAtTime(level, context.currentTime, 0.8);
    filter.frequency.setTargetAtTime(420 - quiet * 300, context.currentTime, 0.8);
  }

  function settle() {
    if (context === null) return;
    const chime = context.createOscillator();
    chime.type = 'sine';
    chime.frequency.value = 329.63;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, context.currentTime + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + 2.4);
    chime.connect(gain);
    gain.connect(context.destination);
    chime.start();
    chime.stop(context.currentTime + 2.6);
  }

  function rest() {
    if (context === null) return;
    master.gain.setTargetAtTime(0.0, context.currentTime, 1.5);
  }

  return { start, setQuiet, settle, rest };
}
