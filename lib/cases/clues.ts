import { getKnownCasePhones } from "./case-characters";

/**
 * Checks if a clue identifier matches any of the allowed target codes/numbers.
 * Normalizes document codes ('A-12' === 'a12' === 'A12' === '12')
 * Normalizes phone numbers by full digits or last 3 digits ('991' === '0988.200.991').
 */
export function isEvidenceMatching(
  clueId: string,
  targetCodes: string[],
): boolean {
  if (!clueId) return false;

  const cleanClue = clueId
    .toLowerCase()
    .replace(/^(doc_|custom_code_|ev_)/i, "")
    .replace(/^[#]/, "")
    .trim();

  const clueDigits = clueId.replace(/\D/g, "");
  const clueIsVoice = /voice|thoại/i.test(clueId);
  const clueIsPhone =
    /phone|sdt|sms|voice/i.test(clueId) ||
    clueDigits.length >= 9 ||
    (clueDigits.length >= 3 &&
      getKnownCasePhones()[clueDigits.slice(-3)] !== undefined);

  const normClueCode = cleanClue.replace(/[-_.\s]/g, "");
  const normClueAlphanum = normClueCode.replace(/^([a-z])0+(\d+)$/, "$1$2");

  const clueNum = parseInt(cleanClue, 10);
  const isClueNumeric =
    !isNaN(clueNum) &&
    cleanClue === String(clueNum).padStart(cleanClue.length, "0");

  return targetCodes.some((target) => {
    if (!target) return false;

    const cleanTarget = target
      .toLowerCase()
      .replace(/^(doc_|custom_code_|ev_)/i, "")
      .replace(/^[#]/, "")
      .trim();

    // 1. Direct string match
    if (cleanClue === cleanTarget) return true;

    const normTargetCode = cleanTarget.replace(/[-_.\s]/g, "");
    const normTargetAlphanum = normTargetCode.replace(
      /^([a-z])0+(\d+)$/,
      "$1$2",
    );

    // 2. Alphanumeric match (A-12 === a12, A-09 === a9 === a-9)
    if (
      normClueCode === normTargetCode ||
      normClueAlphanum === normTargetAlphanum
    )
      return true;

    // 3. Numeric match for integer equivalents
    if (isClueNumeric) {
      const targetNum = parseInt(cleanTarget, 10);
      if (!isNaN(targetNum) && clueNum === targetNum) return true;
      const targetDigitsOnly = cleanTarget.replace(/\D/g, "");
      if (targetDigitsOnly && parseInt(targetDigitsOnly, 10) === clueNum)
        return true;
    } else {
      const clueDigitsOnly = cleanClue.replace(/\D/g, "");
      if (clueDigitsOnly && cleanTarget === clueDigitsOnly) return true;
    }

    // 4. PHONE NUMBER MATCHING (supports scanning 3 last digits or full phone number)
    const targetDigits = target.replace(/\D/g, "");
    const targetIsPhone =
      /phone|sdt|sms|voice/i.test(target) ||
      targetDigits.length >= 9 ||
      (targetDigits.length >= 3 &&
        getKnownCasePhones()[targetDigits.slice(-3)] !== undefined);

    if (
      clueIsPhone ||
      targetIsPhone ||
      (clueDigits.length >= 3 && targetDigits.length >= 3)
    ) {
      if (clueDigits.length >= 3 && targetDigits.length >= 3) {
        if (clueDigits.slice(-3) === targetDigits.slice(-3)) {
          return true;
        }
      }
    }

    return false;
  });
}
