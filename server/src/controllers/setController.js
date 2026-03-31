import mongoose from "mongoose";
import { VocabSet } from "../models/Set.js";
import { Word } from "../models/Word.js";
import { Review } from "../models/Review.js";

async function assertOwner(setId, userId) {
  const set = await VocabSet.findById(setId);
  if (!set) return { error: "NOT_FOUND" };
  if (set.ownerId.toString() !== userId) return { error: "FORBIDDEN" };
  return { set };
}

export async function listSets(req, res, next) {
  try {
    const q = {};
    if (req.query.tag) q.tags = String(req.query.tag);
    const sets = await VocabSet.find({ ownerId: req.userId, ...q }).sort({ updatedAt: -1 });
    res.json({
      sets: sets.map((s) => ({
        id: s._id.toString(),
        title: s.title,
        description: s.description,
        tags: s.tags,
        createdAt: s.createdAt,
        updatedAt: s.updatedAt,
      })),
    });
  } catch (e) {
    next(e);
  }
}

export async function createSet(req, res, next) {
  try {
    const { title, description, tags } = req.body || {};
    if (!title) {
      return res.status(400).json({ error: { code: "VALIDATION", message: "title required" } });
    }
    const set = await VocabSet.create({
      title: String(title).trim(),
      description: description != null ? String(description) : "",
      tags: Array.isArray(tags) ? tags.map(String) : [],
      ownerId: req.userId,
    });
    res.status(201).json({
      set: {
        id: set._id.toString(),
        title: set.title,
        description: set.description,
        tags: set.tags,
      },
    });
  } catch (e) {
    next(e);
  }
}

export async function getSet(req, res, next) {
  try {
    const { setId } = req.params;
    const r = await assertOwner(setId, req.userId);
    if (r.error === "NOT_FOUND") {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Set not found" } });
    }
    if (r.error === "FORBIDDEN") {
      return res.status(403).json({ error: { code: "FORBIDDEN", message: "Not your set" } });
    }
    const words = await Word.find({ setId: r.set._id }).sort({ createdAt: 1 });
    res.json({
      set: {
        id: r.set._id.toString(),
        title: r.set.title,
        description: r.set.description,
        tags: r.set.tags,
      },
      words: words.map((w) => ({
        id: w._id.toString(),
        term: w.term,
        pronunciation: w.pronunciation,
        meaning: w.meaning,
        example: w.example,
        collocations: w.collocations,
        relatedWords: w.relatedWords,
        notes: w.notes,
      })),
    });
  } catch (e) {
    next(e);
  }
}

export async function updateSet(req, res, next) {
  try {
    const { setId } = req.params;
    const r = await assertOwner(setId, req.userId);
    if (r.error === "NOT_FOUND") {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Set not found" } });
    }
    if (r.error === "FORBIDDEN") {
      return res.status(403).json({ error: { code: "FORBIDDEN", message: "Not your set" } });
    }
    const { title, description, tags } = req.body || {};
    if (title != null) r.set.title = String(title).trim();
    if (description != null) r.set.description = String(description);
    if (tags != null) r.set.tags = Array.isArray(tags) ? tags.map(String) : [];
    await r.set.save();
    res.json({
      set: {
        id: r.set._id.toString(),
        title: r.set.title,
        description: r.set.description,
        tags: r.set.tags,
      },
    });
  } catch (e) {
    next(e);
  }
}

export async function deleteSet(req, res, next) {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const { setId } = req.params;
    const r = await assertOwner(setId, req.userId);
    if (r.error === "NOT_FOUND") {
      await session.abortTransaction();
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Set not found" } });
    }
    if (r.error === "FORBIDDEN") {
      await session.abortTransaction();
      return res.status(403).json({ error: { code: "FORBIDDEN", message: "Not your set" } });
    }
    const wordIds = await Word.find({ setId: r.set._id }).distinct("_id");
    await Review.deleteMany({ userId: req.userId, wordId: { $in: wordIds } }).session(session);
    await Word.deleteMany({ setId: r.set._id }).session(session);
    await VocabSet.deleteOne({ _id: r.set._id }).session(session);
    await session.commitTransaction();
    res.json({ success: true });
  } catch (e) {
    await session.abortTransaction();
    next(e);
  } finally {
    session.endSession();
  }
}
