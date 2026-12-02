export interface AvatarStyle {
  bg: string;
  text: string;
  border: string;
}

const AVATAR_PALETTES: AvatarStyle[] = [
  { bg: '#2563EB', text: '#FFFFFF', border: '#1D4ED8' }, // Cobalt Blue
  { bg: '#EFF6FF', text: '#1D4ED8', border: '#BFDBFE' }, // Ice Blue
  { bg: '#09090B', text: '#FFFFFF', border: '#27272A' }, // Pitch Black
  { bg: '#F4F4F5', text: '#18181B', border: '#D4D4D8' }, // Crisp Gray
  { bg: '#1D4ED8', text: '#FFFFFF', border: '#1E40AF' }, // Royal Blue
  { bg: '#E0F2FE', text: '#0369A1', border: '#BAE6FD' }, // Sky Tint
  { bg: '#3F3F46', text: '#FFFFFF', border: '#27272A' }, // Charcoal Gray
  { bg: '#DBEAFE', text: '#1E3A8A', border: '#93C5FD' }, // Powder Blue
  { bg: '#1E293B', text: '#F8FAFC', border: '#0F172A' }, // Deep Slate
  { bg: '#FFFFFF', text: '#09090B', border: '#A1A1AA' }  // Crisp White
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
