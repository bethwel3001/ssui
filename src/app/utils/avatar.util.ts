export interface AvatarStyle {
  bg: string;
  text: string;
  border: string;
}

const AVATAR_PALETTES: AvatarStyle[] = [
  { bg: '#EEF2FF', text: '#3730A3', border: '#C7D2FE' }, // Indigo
  { bg: '#ECFDF5', text: '#065F46', border: '#A7F3D0' }, // Emerald
  { bg: '#FFFBEB', text: '#92400E', border: '#FDE68A' }, // Amber
  { bg: '#FDF2F8', text: '#9D174D', border: '#FBCFE8' }, // Rose
  { bg: '#EFF6FF', text: '#1E40AF', border: '#BFDBFE' }, // Blue
  { bg: '#F5F3FF', text: '#5B21B6', border: '#DDD6FE' }, // Violet
  { bg: '#FFF7ED', text: '#9A3412', border: '#FED7AA' }, // Orange
  { bg: '#ECFEFF', text: '#155E75', border: '#A5F3FC' }, // Cyan
  { bg: '#F7FEE7', text: '#3F6212', border: '#D9F99D' }, // Lime
  { bg: '#FEF2F2', text: '#991B1B', border: '#FECACA' }  // Red
];

const GUEST_ADJECTIVES = [
  'Swift', 'Bright', 'Clever', 'Keen', 'Lively', 'Bold', 'Sharp', 'Calm', 'Sunny', 'Quick'
];

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) - hash + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

/**
 * Returns a deterministic high-contrast avatar palette for a given name or color seed.
 */
export function getAvatarStyle(seed: string): AvatarStyle {
  const normalized = (seed || 'guest').trim().toLowerCase();
  const idx = hashString(normalized) % AVATAR_PALETTES.length;
  return AVATAR_PALETTES[idx];
}

export function getAvatarInitials(name: string): string {
  const clean = (name || '?').trim();
  if (!clean) return '?';
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export interface SessionParticipant {
  id: string;
  name: string;
  colorSeed: string;
}

const PARTICIPANT_STORAGE_KEY = 'ssui_session_participant';

/**
 * Generates or loads a random participant identity (avatar seed + guest alias)
 * per browser tab so live room presence avatars look vibrant and distinct.
 */
export function getOrCreateSessionParticipant(): SessionParticipant {
  if (typeof window === 'undefined') {
    return { id: 'ssr', name: 'Guest', colorSeed: 'guest' };
  }

  try {
    const raw = sessionStorage.getItem(PARTICIPANT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.id && parsed?.colorSeed) return parsed;
    }
  } catch {
    // Regenerate on parse error
  }

  const randNum = Math.floor(10 + Math.random() * 89);
  const adj = GUEST_ADJECTIVES[Math.floor(Math.random() * GUEST_ADJECTIVES.length)];
  const participant: SessionParticipant = {
    id: 'p-' + Math.random().toString(36).slice(2, 9),
    name: `${adj} #${randNum}`,
    colorSeed: `${adj}-${randNum}-${Math.random().toString(36).slice(2, 6)}`
  };

  try {
    sessionStorage.setItem(PARTICIPANT_STORAGE_KEY, JSON.stringify(participant));
  } catch {
    // Ignore storage quota errors
  }

  return participant;
}
