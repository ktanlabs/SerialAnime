export const INVITE_CODE_LENGTH = 8;
const INVITE_CODE_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz"; // karışabilecek karakterler (0/o, 1/l/i) çıkarıldı

export function isValidInviteCodeFormat(code: string): boolean {
  return new RegExp(`^[${INVITE_CODE_ALPHABET}]{${INVITE_CODE_LENGTH}}$`).test(code);
}

export function normalizeInviteCode(input: string): string {
  return input.trim().toLowerCase();
}

export { INVITE_CODE_ALPHABET };

export const INVITE_REWARD = {
  inviterXp: 40,
  inviterCredits: 30,
  inviteeXp: 20,
  inviteeCredits: 15,
} as const;
