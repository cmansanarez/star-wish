// Eight stars, one FM voice, one shared reverb.
let engine, starting, library;

// Fetch Tone.js ahead of the first tap without holding up the greeting.
export function loadTone() {
  return library ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = './vendor/Tone.js';
    script.onload = resolve;
    script.onerror = () => { library = null; script.remove(); reject(new Error('Tone.js did not load')); };
    document.head.append(script);
  });
}

// Touch pointerdown doesn't count as a user gesture for audio, so resume the
// context again on events that do.
function unlock() {
  if (!engine && !starting) return;
  const context = window.Tone?.getContext().rawContext;
  if (context && context.state !== 'running') context.resume().catch(() => {});
}
['pointerup', 'touchend', 'keydown', 'click'].forEach(type => document.addEventListener(type, unlock, { passive: true }));

export function startAudio() {
  if (engine) return Promise.resolve(engine);
  return starting ??= build().finally(() => { starting = null; });
}

async function build() {
  // Let iPhones play sound even when the ring/silent switch is on silent.
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}
  if (!window.Tone) await loadTone();
  const Tone = window.Tone;
  // A context that isn't allowed to run yet never settles; unlock() finishes the job.
  await Promise.race([Tone.start(), new Promise(resolve => setTimeout(resolve, 600))]);
  Tone.getContext().lookAhead = .02; // keeps live taps responsive

  const limiter = new Tone.Limiter(-2).toDestination();
  const reverb = new Tone.Reverb({ decay: 3, wet: .25 }).connect(limiter);
  const synth = new Tone.PolySynth(Tone.FMSynth, {
    harmonicity: 3.5,
    modulationIndex: 2,
    oscillator: { type: 'sine' },
    modulation: { type: 'sine' },
    // The strike: a flash of metal that is gone before the note is.
    modulationEnvelope: { attack: .002, decay: .22, sustain: 0, release: .2 },
    envelope: { attack: .005, decay: .5, sustain: .4, release: 1.5 },
    volume: -6
  }).connect(reverb);

  return engine = {
    now: () => Tone.now(),
    delay: () => Tone.getContext().rawContext.outputLatency || 0,
    play: (notes, duration, time, velocity = .76) => synth.triggerAttackRelease(notes, duration, time, velocity),
    attack: note => synth.triggerAttack(note, Tone.now(), .76),
    release: (note, wait) => synth.triggerRelease(note, Tone.now() + wait),
    silence: () => synth.releaseAll()
  };
}
