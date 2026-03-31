import { VocabSet } from "../models/Set.js";
import { Word } from "../models/Word.js";
import { GameScore } from "../models/GameScore.js";

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

async function assertSetAccess(setId, userId) {
  const set = await VocabSet.findById(setId);
  if (!set) return { error: "NOT_FOUND" };
  if (set.ownerId.toString() !== userId) return { error: "FORBIDDEN" };
  return { set };
}

export async function matchDeck(req, res, next) {
  try {
    const { setId } = req.body || {};
    if (!setId) {
      return res.status(400).json({ error: { code: "VALIDATION", message: "setId required" } });
    }
    const r = await assertSetAccess(setId, req.userId);
    if (r.error === "NOT_FOUND") {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Set not found" } });
    }
    if (r.error === "FORBIDDEN") {
      return res.status(403).json({ error: { code: "FORBIDDEN", message: "Not your set" } });
    }
    const words = await Word.find({ setId: r.set._id }).limit(50);
    const slice = shuffle(words).slice(0, Math.min(8, words.length));
    const terms = slice.map((w) => ({ id: w._id.toString(), text: w.term }));
    const meanings = shuffle(slice.map((w) => ({ id: w._id.toString(), text: w.meaning })));
    res.json({ sessionId: `${Date.now()}-${req.userId}`, terms, meanings });
  } catch (e) {
    next(e);
  }
}

export async function fillBlankQuestion(req, res, next) {
  try {
    const { setId } = req.body || {};
    if (!setId) {
      return res.status(400).json({ error: { code: "VALIDATION", message: "setId required" } });
    }
    const r = await assertSetAccess(setId, req.userId);
    if (r.error) {
      const status = r.error === "NOT_FOUND" ? 404 : 403;
      return res.status(status).json({
        error: { code: r.error, message: r.error === "NOT_FOUND" ? "Set not found" : "Not your set" },
      });
    }
    const words = await Word.find({ setId: r.set._id, example: { $ne: "" } });
    if (!words.length) {
      return res.status(400).json({
        error: { code: "NO_EXAMPLES", message: "Add words with example sentences first" },
      });
    }
    const w = words[Math.floor(Math.random() * words.length)];
    const term = w.term;
    const ex = w.example;
    const blank = ex.replace(new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), "____");
    const others = words.filter((x) => x._id.toString() !== w._id.toString());
    const distractors = shuffle(others)
      .slice(0, Math.min(3, others.length))
      .map((x) => x.term);
    const choices = shuffle([term, ...distractors]);
    res.json({
      questionId: w._id.toString(),
      sentence: blank,
      choices,
      answer: term,
    });
  } catch (e) {
    next(e);
  }
}

function scrambleLetters(term) {
  const letters = String(term || "")
    .replace(/[^a-zA-Z]/g, "")
    .toLowerCase()
    .split("");
  if (letters.length < 3) return null;
  const original = letters.join("");
  let scrambled = original;
  let guard = 0;
  do {
    scrambled = shuffle([...letters]).join("");
    guard++;
  } while (scrambled === original && guard < 30);
  return scrambled;
}

/** Xếp chữ (Unscramble/Anagram) */
export async function anagramQuestion(req, res, next) {
  try {
    const { setId } = req.body || {};
    if (!setId) {
      return res.status(400).json({ error: { code: "VALIDATION", message: "setId required" } });
    }
    const r = await assertSetAccess(setId, req.userId);
    if (r.error) {
      const status = r.error === "NOT_FOUND" ? 404 : 403;
      return res.status(status).json({
        error: { code: r.error, message: r.error === "NOT_FOUND" ? "Set not found" : "Not your set" },
      });
    }
    const words = await Word.find({ setId: r.set._id });
    const candidates = words.filter((w) => scrambleLetters(w.term) != null);
    if (!candidates.length) {
      return res.status(400).json({ error: { code: "NO_WORDS", message: "Bộ cần từ ít nhất 3 chữ cái" } });
    }
    const w = candidates[Math.floor(Math.random() * candidates.length)];
    res.json({
      wordId: w._id.toString(),
      scrambled: scrambleLetters(w.term),
      hint: String(w.meaning || "").slice(0, 120) + (String(w.meaning || "").length > 120 ? "…" : ""),
    });
  } catch (e) {
    next(e);
  }
}

export async function anagramCheck(req, res, next) {
  try {
    const { setId, wordId, answer } = req.body || {};
    if (!setId || !wordId || answer == null) {
      return res.status(400).json({ error: { code: "VALIDATION", message: "setId, wordId, answer required" } });
    }
    const r = await assertSetAccess(setId, req.userId);
    if (r.error) {
      const status = r.error === "NOT_FOUND" ? 404 : 403;
      return res.status(status).json({
        error: { code: r.error, message: r.error === "NOT_FOUND" ? "Set not found" : "Not your set" },
      });
    }
    const word = await Word.findOne({ _id: wordId, setId: r.set._id });
    if (!word) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Word not found" } });
    }
    const ok = String(answer).trim().toLowerCase() === String(word.term).trim().toLowerCase();
    res.json({ correct: ok, answer: word.term });
  } catch (e) {
    next(e);
  }
}

/** Picture Guess (visual) — dùng emoji/icon đơn giản (không cần upload ảnh) */
const PICTURE_BANK = [
  { visual: "⏰", answer: "time", choices: ["time", "table", "tiger", "title"] },
  { visual: "📚", answer: "book", choices: ["book", "boot", "cook", "look"] },
  { visual: "🚗", answer: "car", choices: ["car", "cat", "cap", "can"] },
  { visual: "🌧️", answer: "rain", choices: ["rain", "train", "pain", "gain"] },
  { visual: "🍎", answer: "apple", choices: ["apple", "apply", "angle", "ankle"] },
  { visual: "🏠", answer: "house", choices: ["house", "horse", "mouse", "noise"] },
  { visual: "📱", answer: "phone", choices: ["phone", "phase", "photo", "shore"] },
  { visual: "✈️", answer: "plane", choices: ["plane", "plate", "place", "plans"] },
];

export async function pictureQuestion(_req, res) {
  const q = PICTURE_BANK[Math.floor(Math.random() * PICTURE_BANK.length)];
  res.json({ visual: q.visual, choices: q.choices });
}

export async function pictureCheck(req, res) {
  const { visual, answer } = req.body || {};
  const q = PICTURE_BANK.find((x) => x.visual === visual);
  if (!q) return res.status(400).json({ error: { code: "VALIDATION", message: "Invalid visual" } });
  const ok = String(answer || "").trim().toLowerCase() === q.answer.toLowerCase();
  res.json({ correct: ok, answer: q.answer });
}

export async function recordGameScore(req, res, next) {
  try {
    const { gameType, setId, score } = req.body || {};
    if (!gameType || !setId || score == null) {
      return res.status(400).json({
        error: { code: "VALIDATION", message: "gameType, setId, score required" },
      });
    }
    const r = await assertSetAccess(setId, req.userId);
    if (r.error) {
      const status = r.error === "NOT_FOUND" ? 404 : 403;
      return res.status(status).json({
        error: { code: r.error, message: r.error === "NOT_FOUND" ? "Set not found" : "Not your set" },
      });
    }
    const xpEarned = Math.max(0, Math.min(100, Number(score)));
    await GameScore.create({
      userId: req.userId,
      setId: r.set._id,
      gameType,
      score: Number(score),
      xpEarned,
    });
    req.user.totalXp = (req.user.totalXp || 0) + xpEarned;
    await req.user.save();
    res.json({ success: true, totalXp: req.user.totalXp });
  } catch (e) {
    next(e);
  }
}
