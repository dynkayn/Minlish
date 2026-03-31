import { VocabSet } from "../models/Set.js";
import { Word } from "../models/Word.js";

async function assertSetOwner(setId, userId) {
  const set = await VocabSet.findById(setId);
  if (!set) return { error: "NOT_FOUND" };
  if (set.ownerId.toString() !== userId) return { error: "FORBIDDEN" };
  return { set };
}

export async function addWord(req, res, next) {
  try {
    const { setId } = req.params;
    const r = await assertSetOwner(setId, req.userId);
    if (r.error === "NOT_FOUND") {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Set not found" } });
    }
    if (r.error === "FORBIDDEN") {
      return res.status(403).json({ error: { code: "FORBIDDEN", message: "Not your set" } });
    }
    const body = req.body || {};
    if (!body.term || !body.meaning) {
      return res.status(400).json({
        error: { code: "VALIDATION", message: "term and meaning required" },
      });
    }
    const word = await Word.create({
      setId: r.set._id,
      term: String(body.term).trim(),
      pronunciation: body.pronunciation != null ? String(body.pronunciation) : "",
      meaning: String(body.meaning).trim(),
      example: body.example != null ? String(body.example) : "",
      collocations: body.collocations != null ? String(body.collocations) : "",
      relatedWords: body.relatedWords != null ? String(body.relatedWords) : "",
      notes: body.notes != null ? String(body.notes) : "",
    });
    res.status(201).json({
      word: {
        id: word._id.toString(),
        term: word.term,
        pronunciation: word.pronunciation,
        meaning: word.meaning,
        example: word.example,
        collocations: word.collocations,
        relatedWords: word.relatedWords,
        notes: word.notes,
      },
    });
  } catch (e) {
    next(e);
  }
}

export async function updateWord(req, res, next) {
  try {
    const { setId, wordId } = req.params;
    const r = await assertSetOwner(setId, req.userId);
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
    const body = req.body || {};
    const fields = [
      "term",
      "pronunciation",
      "meaning",
      "example",
      "collocations",
      "relatedWords",
      "notes",
    ];
    for (const f of fields) {
      if (body[f] != null) word[f] = String(body[f]);
    }
    if (!word.term || !word.meaning) {
      return res.status(400).json({
        error: { code: "VALIDATION", message: "term and meaning required" },
      });
    }
    await word.save();
    res.json({
      word: {
        id: word._id.toString(),
        term: word.term,
        pronunciation: word.pronunciation,
        meaning: word.meaning,
        example: word.example,
        collocations: word.collocations,
        relatedWords: word.relatedWords,
        notes: word.notes,
      },
    });
  } catch (e) {
    next(e);
  }
}

export async function deleteWord(req, res, next) {
  try {
    const { setId, wordId } = req.params;
    const r = await assertSetOwner(setId, req.userId);
    if (r.error) {
      const status = r.error === "NOT_FOUND" ? 404 : 403;
      return res.status(status).json({
        error: { code: r.error, message: r.error === "NOT_FOUND" ? "Set not found" : "Not your set" },
      });
    }
    const word = await Word.findOneAndDelete({ _id: wordId, setId: r.set._id });
    if (!word) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Word not found" } });
    }
    const { Review } = await import("../models/Review.js");
    await Review.deleteOne({ userId: req.userId, wordId: word._id });
    res.json({ success: true });
  } catch (e) {
    next(e);
  }
}

export async function deleteAllWordsInSet(req, res, next) {
  try {
    const { setId } = req.params;
    const r = await assertSetOwner(setId, req.userId);
    if (r.error) {
      const status = r.error === "NOT_FOUND" ? 404 : 403;
      return res.status(status).json({
        error: { code: r.error, message: r.error === "NOT_FOUND" ? "Set not found" : "Not your set" },
      });
    }

    const wordIds = await Word.find({ setId: r.set._id }).distinct("_id");
    const { Review } = await import("../models/Review.js");
    await Review.deleteMany({ userId: req.userId, wordId: { $in: wordIds } });
    const del = await Word.deleteMany({ setId: r.set._id });

    res.json({ success: true, deletedWords: del.deletedCount || 0 });
  } catch (e) {
    next(e);
  }
}
