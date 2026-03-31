/**
 * Lịch ôn theo mức đánh giá (đúng mô tả trong báo cáo):
 * - Một lần nữa: interval = 1 ngày, EF giảm ~20%
 * - Khó: EF giảm ~15%, interval = interval_old × EF × hệ số < 1
 * - Tốt: giữ EF, interval = interval_old × EF
 * - Dễ: EF tăng ~15%, interval = interval_old × EF
 *
 * EF được clamp trong [1.1, 3.0]. interval tối thiểu 1 ngày.
 */
const EF_MIN = 1.1;
const EF_MAX = 3.0;
const HARD_INTERVAL_FACTOR = 0.95;

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function startNextAtUtcMidnight(today, intervalDays) {
  const next = new Date(today);
  next.setUTCDate(next.getUTCDate() + intervalDays);
  next.setUTCHours(0, 0, 0, 0);
  return next;
}

/**
 * @param {'again'|'hard'|'good'|'easy'} band
 * @param {{ easinessFactor?: number, intervalDays?: number, repetitions?: number }} prev
 * @param {Date} today
 */
export function srsUpdateByRating(band, prev, today) {
  let EF = prev.easinessFactor ?? 2.5;
  let intervalDays = prev.intervalDays ?? 0;
  let repetitions = prev.repetitions ?? 0;

  const baseInterval = Math.max(1, intervalDays || 1);
  const r = String(band || "good").toLowerCase();

  if (r === "again") {
    repetitions = 0;
    intervalDays = 1;
    EF = clamp(EF * 0.8, EF_MIN, EF_MAX);
  } else if (r === "hard") {
    EF = clamp(EF * 0.85, EF_MIN, EF_MAX);
    intervalDays = Math.max(1, Math.round(baseInterval * EF * HARD_INTERVAL_FACTOR));
    repetitions += 1;
  } else if (r === "easy") {
    EF = clamp(EF * 1.15, EF_MIN, EF_MAX);
    intervalDays = Math.max(1, Math.round(baseInterval * EF));
    repetitions += 1;
  } else {
    // good
    intervalDays = Math.max(1, Math.round(baseInterval * EF));
    repetitions += 1;
  }

  return {
    easinessFactor: Math.round(EF * 1000) / 1000,
    intervalDays,
    repetitions,
    lastReviewAt: today,
    nextReviewAt: startNextAtUtcMidnight(today, intervalDays),
  };
}

/** Chuẩn hóa từ request: rating (EN/VI) hoặc quality 0–5 */
export function normalizeRatingBand(rating, quality) {
  if (rating != null && String(rating).trim() !== "") {
    const s = String(rating).toLowerCase().trim();
    const map = {
      again: "again",
      hard: "hard",
      good: "good",
      easy: "easy",
      "một lần nữa": "again",
      "mot lan nua": "again",
      khó: "hard",
      kho: "hard",
      "tốt": "good",
      tot: "good",
      "dễ": "easy",
      de: "easy",
    };
    return map[s] || null;
  }

  if (quality != null && Number.isFinite(Number(quality))) {
    const q = Number(quality);
    if (q <= 0) return "again";
    if (q <= 2) return "hard";
    if (q <= 4) return "good";
    return "easy";
  }

  return null;
}

export function isSuccessfulRecall(band) {
  return band === "good" || band === "easy";
}

