import mongoose from "mongoose";
import { VocabSet } from "../models/Set.js";
import { Word } from "../models/Word.js";
import { Review } from "../models/Review.js";
import { srsUpdateByRating, normalizeRatingBand, isSuccessfulRecall } from "../services/srsCustomService.js";

function startOfUtcDay(d) {
  const x = new Date(d);
  x.setUTCHours(0, 0, 0, 0);
  return x;
}

function endOfUtcDay(d) {
  const x = new Date(d);
  x.setUTCHours(23, 59, 59, 999);
  return x;
}

async function getOwnerSetIds(userId) {
  const sets = await VocabSet.find({ ownerId: userId }).select("_id");
  return sets.map((s) => s._id);
}

export async function dailyPlan(req, res, next) {
  try {
    const now = new Date();
    const dayStart = startOfUtcDay(now);
    const dayEnd = endOfUtcDay(now);
    const setIds = await getOwnerSetIds(req.userId);

    const wordIdsInSets = await Word.find({ setId: { $in: setIds } }).distinct("_id");
    const reviewed = await Review.find({
      userId: req.userId,
      wordId: { $in: wordIdsInSets },
    }).select("wordId");
    const reviewedSet = new Set(reviewed.map((r) => r.wordId.toString()));

    const newWords = wordIdsInSets.filter((id) => !reviewedSet.has(id.toString())).length;

    const dueReviews = await Review.countDocuments({
      userId: req.userId,
      wordId: { $in: wordIdsInSets },
      nextReviewAt: { $lte: dayEnd },
    });

    res.json({
      newWords,
      dueReviews,
      dailyNewWords: req.user.dailyNewWords,
    });
  } catch (e) {
    next(e);
  }
}

export async function nextCard(req, res, next) {
  try {
    const now = new Date();
    const dayStart = startOfUtcDay(now);
    const dayEnd = endOfUtcDay(now);
    let setIdFilter = {};
    if (req.query.setId) {
      const sid = String(req.query.setId);
      if (!mongoose.isValidObjectId(sid)) {
        return res.status(400).json({ error: { code: "VALIDATION", message: "Invalid setId" } });
      }
      setIdFilter = { _id: new mongoose.Types.ObjectId(sid) };
    }

    const sets = await VocabSet.find({ ownerId: req.userId, ...setIdFilter });
    if (!sets.length) {
      return res.json({
        card: null,
        stats: { dueReviews: 0, newWordsLeft: 0 },
        message: "No sets",
      });
    }

    const setIds = sets.map((s) => s._id);
    const allWords = await Word.find({ setId: { $in: setIds } }).sort({ createdAt: 1 });

    const reviews = await Review.find({ userId: req.userId, wordId: { $in: allWords.map((w) => w._id) } });
    const reviewByWord = new Map(reviews.map((r) => [r.wordId.toString(), r]));

    const due = [];
    const notStarted = [];
    for (const w of allWords) {
      const r = reviewByWord.get(w._id.toString());
      if (!r) {
        notStarted.push(w);
        continue;
      }
      if (r.nextReviewAt && r.nextReviewAt <= dayEnd) due.push({ word: w, review: r });
    }

    let pick = null;
    let isNew = false;
    if (due.length) {
      due.sort((a, b) => (a.review.nextReviewAt || 0) - (b.review.nextReviewAt || 0));
      pick = due[0].word;
    } else {
      const cap = req.user.dailyNewWords || 10;
      const introducedToday = await Review.countDocuments({
        userId: req.userId,
        createdAt: { $gte: dayStart },
      });
      const newLeft = Math.max(0, cap - introducedToday);
      if (notStarted.length && newLeft > 0) {
        pick = notStarted[0];
        isNew = true;
      }
    }

    const dueReviews = due.length;
    const newWordsLeft = Math.max(
      0,
      (req.user.dailyNewWords || 10) -
        (await Review.countDocuments({ userId: req.userId, createdAt: { $gte: dayStart } }))
    );

    if (!pick) {
      return res.json({
        card: null,
        stats: { dueReviews: 0, newWordsLeft },
        message: "Nothing due",
      });
    }

    res.json({
      card: {
        wordId: pick._id.toString(),
        term: pick.term,
        pronunciation: pick.pronunciation,
        meaning: pick.meaning,
        example: pick.example,
        isNew,
      },
      stats: { dueReviews, newWordsLeft },
    });
  } catch (e) {
    next(e);
  }
}

async function updateStreak(user, today) {
  const dayStart = startOfUtcDay(today);
  const last = user.lastStudyDate ? startOfUtcDay(user.lastStudyDate) : null;
  if (!last) {
    user.streakDays = 1;
  } else {
    const diffDays = Math.round((dayStart - last) / (86400000));
    if (diffDays === 0) {
      /* same day */
    } else if (diffDays === 1) {
      user.streakDays = (user.streakDays || 0) + 1;
    } else {
      user.streakDays = 1;
    }
  }
  user.lastStudyDate = today;
}

export async function submitAnswer(req, res, next) {
  try {
    const { wordId, quality, rating } = req.body || {};
    const band = normalizeRatingBand(rating, quality);
    if (!wordId || !band) {
      return res.status(400).json({
        error: {
          code: "VALIDATION",
          message: "wordId và rating (again/hard/good/easy) hoặc quality 0–5 là bắt buộc",
        },
      });
    }

    const word = await Word.findById(wordId).populate("setId");
    if (!word || !word.setId) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Word not found" } });
    }
    if (word.setId.ownerId.toString() !== req.userId) {
      return res.status(403).json({ error: { code: "FORBIDDEN", message: "Not your word" } });
    }

    const now = new Date();
    let review = await Review.findOne({ userId: req.userId, wordId: word._id });
    const prev = review
      ? {
          easinessFactor: review.easinessFactor,
          intervalDays: review.intervalDays,
          repetitions: review.repetitions,
        }
      : { easinessFactor: 2.5, intervalDays: 0, repetitions: 0 };

    const nextState = srsUpdateByRating(band, prev, now);

    if (!review) {
      review = new Review({
        userId: req.userId,
        wordId: word._id,
        ...nextState,
      });
    } else {
      Object.assign(review, nextState);
    }

    review.totalAttempts = (review.totalAttempts || 0) + 1;
    if (isSuccessfulRecall(band)) review.correctCount = (review.correctCount || 0) + 1;

    await review.save();

    const qXp = band === "easy" ? 5 : band === "good" ? 4 : band === "hard" ? 2 : 0;
    const xp = isSuccessfulRecall(band) ? 5 + qXp : 1;
    req.user.totalXp = (req.user.totalXp || 0) + xp;
    await updateStreak(req.user, now);
    await req.user.save();

    res.json({
      review: {
        easinessFactor: review.easinessFactor,
        intervalDays: review.intervalDays,
        repetitions: review.repetitions,
        nextReviewAt: review.nextReviewAt,
      },
      xpGained: xp,
    });
  } catch (e) {
      next(e);
  }
}
