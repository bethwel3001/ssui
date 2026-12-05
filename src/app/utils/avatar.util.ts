export interface AvatarStyle {
  bg: string;
  text: string;
  border: string;
}

const AVATAR_PALETTES: AvatarStyle[] = [
  { bg: '#2563EB', text: '#FFFFFF', border: '#1D4ED8' }, // Cobalt Blue
  { bg: '#059669', text: '#FFFFFF', border: '#047857' }, // Emerald
  { bg: '#4F46E5', text: '#FFFFFF', border: '#4338CA' }, // Electric Indigo
  { bg: '#0284C7', text: '#FFFFFF', border: '#0369A1' }, // Sky Blue
  { bg: '#7C3AED', text: '#FFFFFF', border: '#6D28D9' }, // Vivid Violet
  { bg: '#0D9488', text: '#FFFFFF', border: '#0F766E' }, // Teal
  { bg: '#18181B', text: '#FFFFFF', border: '#27272A' }, // Charcoal Black
  { bg: '#DBEAFE', text: '#1E40AF', border: '#93C5FD' }, // Soft Blue
  { bg: '#334155', text: '#FFFFFF', border: '#1E293B' }, // Slate
  { bg: '#F1F5F9', text: '#0F172A', border: '#CBD5E1' }  // Crisp Gray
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

export function getAvatarCharacterIndex(seed: string): number {
  const normalized = (seed || 'guest').trim().toLowerCase();
  return hashString(normalized) % 10;
}

export interface SessionParticipant {
  id: string;
  name: string;
  colorSeed: string;
}

const PARTICIPANT_STORAGE_KEY = 'ssui_session_participant';

export function generateRandomParticipant(existingId?: string): SessionParticipant {
  const randNum = Math.floor(10 + Math.random() * 89);
  const adj = GUEST_ADJECTIVES[Math.floor(Math.random() * GUEST_ADJECTIVES.length)];
  return {
    id: existingId || 'p-' + Math.random().toString(36).slice(2, 9),
    name: `${adj} #${randNum}`,
    colorSeed: `${adj}-${randNum}-${Math.random().toString(36).slice(2, 6)}`
  };
}

export function saveSessionParticipant(participant: SessionParticipant): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(PARTICIPANT_STORAGE_KEY, JSON.stringify(participant));
  } catch {
    // Ignore storage quota errors
  }
}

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
      if (parsed?.id && parsed?.colorSeed && parsed?.name) return parsed;
    }
  } catch {
    // Regenerate on parse error
  }

  const participant = generateRandomParticipant();
  saveSessionParticipant(participant);
  return participant;
}
