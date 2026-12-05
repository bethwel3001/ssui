/**
 * Zero-dependency Web Audio synthesizer for subtle, responsive UI sounds.
 */

let audioCtx: AudioContext | null = null;
const SOUND_MUTED_KEY = 'ssui_sound_muted';

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioContextClass =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function isSoundMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(SOUND_MUTED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SOUND_MUTED_KEY, String(muted));
  } catch {
    // Ignore storage errors
  }
}

function playNotes(
  notes: number[],
  stepSec: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  peakGain = 0.055
): void {
  if (isSoundMuted()) return;
  const ctx = getContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + idx * stepSec;

      osc.type = type;
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peakGain, start + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + durationSec + 0.01);
    });
  } catch {
    // Ignore autoplay errors before user gesture
  }
}

/**
 * Plays a crisp Kahoot-like ascending triad when entering or creating a room.
 */
export function playRoomEntrySound(): void {
  playNotes([523.25, 659.25, 783.99], 0.055, 0.17, 'sine', 0.055);
}

/**
 * Plays a gentle descending two-note cue when leaving a room.
 */
export function playRoomExitSound(): void {
  playNotes([659.25, 493.88], 0.05, 0.14, 'sine', 0.045);
}

/**
 * Plays a decisive descending cadence when the host permanently closes a room.
 */
export function playRoomCloseSound(): void {
  playNotes([587.33, 440.0, 349.23], 0.065, 0.18, 'triangle', 0.05);
}

/**
 * Plays a playful ascending Kahoot-style pop chime when someone hops into the room.
 */
export function playParticipantJoinSound(): void {
  playNotes([659.25, 880.0], 0.045, 0.13, 'triangle', 0.045);
}

/**
 * Plays a subtle, swift pop sound on upvotes, reactions, votes, or new questions.
 */
export function playPopSound(): void {
  if (isSoundMuted()) return;
  const ctx = getContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.045);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  } catch {
    // Ignore audio context errors
  }
}
