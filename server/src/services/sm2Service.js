/**
 * SM-2 spaced repetition update.
 * @param {{
 *   easinessFactor: number,
 *   intervalDays: number,
 *   repetitions: number
 * }} prev
 * @param {number} quality 0–5
 * @param {Date} today
 */
export function sm2Update(prev, quality, today) {
  let EF = prev.easinessFactor ?? 2.5;
  let repetitions = prev.repetitions ?? 0;
  let intervalDays = prev.intervalDays ?? 0;

  if (quality < 3) {
    repetitions = 0;
    intervalDays = 1;
    EF -= 0.1;
  } else {
    repetitions += 1;
    if (repetitions === 1) {
      intervalDays = 1;
    } else if (repetitions === 2) {
      intervalDays = 6;
    } else {
      intervalDays = Math.max(1, Math.round(intervalDays * EF));
    }
    EF = EF + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  }

  if (EF < 1.3) EF = 1.3;

  const next = new Date(today);
  next.setUTCDate(next.getUTCDate() + intervalDays);
  next.setUTCHours(0, 0, 0, 0);

  return {
    easinessFactor: EF,
    intervalDays,
    repetitions,
    lastReviewAt: today,
    nextReviewAt: next,
  };
}

/** Map UI labels to SM-2 quality */
export function ratingToQuality(rating) {
  const map = { again: 0, hard: 2, good: 4, easy: 5 };
  if (typeof rating === "string") return map[rating.toLowerCase()] ?? 4;
  const n = Number(rating);
  if (Number.isFinite(n) && n >= 0 && n <= 5) return n;
  return 4;
}
