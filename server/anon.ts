export const AVATAR_PALETTE = [
  '#0EA5E9',
  '#F59E0B',
  '#10B981',
  '#8B5CF6',
  '#EF4444',
  '#14B8A6',
  '#EC4899',
  '#6366F1',
];

/** "C-" + random 4-digit number (1000-9999) not already in `existing`. */
export function generateAnonCode(existing: Set<string>): string {
  for (let i = 0; i < 50; i++) {
    const code = `C-${Math.floor(1000 + Math.random() * 9000)}`;
    if (!existing.has(code)) return code;
  }
  throw new Error('Could not generate a unique anonymous code');
}

export function pickAvatarColor(index: number): string {
  return AVATAR_PALETTE[((index % AVATAR_PALETTE.length) + AVATAR_PALETTE.length) % AVATAR_PALETTE.length];
}
