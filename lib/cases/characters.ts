import { isAdminBypassCode } from "./admin-bypass";
import { getActiveCaseCharacters, isVictimReference } from "./case-characters";
import { normalizeForMatch } from "@/lib/utils/text";

export interface SuspectCharacter {
  id: string;
  canonicalName: string;
  aliases: string[];
  role: string;
  avatarUrl: string;
  slotIndex: number;
}

export const DEFAULT_AVATAR_PLACEHOLDER = "/images/avatar_placeholder.svg";

/**
 * Nhân vật có thể bị nêu tên (mọi vai trừ nạn nhân) của vụ án đang chơi,
 * đọc từ bảng `case_characters` qua registry/context.
 */
export function getValidCaseCharacters(): SuspectCharacter[] {
  return getActiveCaseCharacters()
    .filter((c) => c.role !== "victim")
    .map((c) => ({
      id: c.key,
      canonicalName: c.name,
      aliases: c.aliases,
      role: c.description || "",
      avatarUrl: c.avatar_url || c.avatarUrl || DEFAULT_AVATAR_PLACEHOLDER,
      slotIndex: c.slot_index,
    }));
}


export function findValidCaseCharacter(
  input: string,
  extraCharacters?: SuspectCharacter[],
): SuspectCharacter | null {
  const raw = (input || "").trim().toLowerCase();
  if (!raw) return null;
  if (isAdminBypassCode(raw)) {
    return getValidCaseCharacters()[0] ?? null;
  }
  const cleanRaw = normalizeForMatch(raw);
  const rawWords = cleanRaw.split(/\s+/).filter(Boolean);
  const pool =
    Array.isArray(extraCharacters) && extraCharacters.length > 0
      ? [...getValidCaseCharacters(), ...extraCharacters]
      : getValidCaseCharacters();

  // 1. Exact match on id, canonicalName, or any alias (with/without diacritics)
  for (const c of pool) {
    if (c.id === raw || c.id === cleanRaw) return c;
    if (
      c.canonicalName.toLowerCase() === raw ||
      normalizeForMatch(c.canonicalName) === cleanRaw
    )
      return c;
    if (c.aliases?.some((a) => a === raw || normalizeForMatch(a) === cleanRaw))
      return c;
  }

  // 2. Word boundary / exact token match for aliases
  for (const c of pool) {
    if (!c.aliases) continue;
    for (const alias of c.aliases) {
      const cleanAlias = normalizeForMatch(alias);
      const aliasWords = cleanAlias.split(/\s+/).filter(Boolean);
      if (aliasWords.length === 1) {
        if (rawWords.includes(aliasWords[0])) {
          return c;
        }
      } else {
        if (cleanRaw.includes(cleanAlias)) {
          return c;
        }
      }
    }
  }

  return null;
}

export function getCanonicalSuspectKey(
  suspect: { id?: string; name: string },
  extraCharacters?: SuspectCharacter[],
) {
  const pool =
    Array.isArray(extraCharacters) && extraCharacters.length > 0
      ? [...getValidCaseCharacters(), ...extraCharacters]
      : getValidCaseCharacters();

  // 1. Exact ID match first (handling prefixes like node-suspect- or suspect-)
  const rawId = (suspect.id || "").toLowerCase();
  const cleanId = rawId.replace(/^(node-)?suspect-/, "");
  const exactIdChar = pool.find((c) => c.id === cleanId);
  if (exactIdChar) {
    return {
      canonicalId: exactIdChar.id,
      slotIndex: exactIdChar.slotIndex,
      canonicalName: exactIdChar.canonicalName,
      photoUrl: exactIdChar.avatarUrl,
    };
  }

  // 2. Strict character matching by name or id
  const char =
    findValidCaseCharacter(suspect.name || "", extraCharacters) ||
    findValidCaseCharacter(suspect.id || "", extraCharacters);
  if (char) {
    return {
      canonicalId: char.id,
      slotIndex: char.slotIndex,
      canonicalName: char.canonicalName,
      photoUrl: char.avatarUrl,
    };
  }

  const lower = (suspect.name || "").trim().toLowerCase();
  const fallbackId = cleanId || lower.replace(/[^a-z0-9_-]/g, "") || "suspect";
  return {
    canonicalId: fallbackId,
    slotIndex: 4,
    canonicalName: suspect.name,
    photoUrl: undefined,
  };
}
