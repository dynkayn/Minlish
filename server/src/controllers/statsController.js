import { VocabSet } from "../models/Set.js";
import { Word } from "../models/Word.js";
import { Review } from "../models/Review.js";
import mongoose from "mongoose";
import { GameScore } from "../models/GameScore.js";

export async function summary(req, res, next) {
  try {
    const setIds = await VocabSet.find({ ownerId: req.userId }).distinct("_id");
    const totalWords = await Word.countDocuments({ setId: { $in: setIds } });

    const reviews = await Review.find({ userId: req.userId, wordId: { $exists: true } });
    let accuracy = 0;
    let attempts = 0;
    let correct = 0;
    for (const r of reviews) {
      attempts += r.totalAttempts || 0;
      correct += r.correctCount || 0;
    }
    if (attempts > 0) accuracy = Math.round((correct / attempts) * 1000) / 10;

    const mastered = reviews.filter((r) => r.repetitions >= 2 && r.intervalDays >= 6).length;

    const cefrOrder = ["A1", "A2", "B1", "B2", "C1", "C2"];
    const baseIdx = Math.max(0, cefrOrder.indexOf(req.user.level || "A2"));
    let estIdx = baseIdx;
    if (mastered >= 80 && accuracy >= 70) estIdx = Math.min(5, baseIdx + 2);
    else if (mastered >= 40 && accuracy >= 60) estIdx = Math.min(5, baseIdx + 1);
    if (accuracy > 0 && accuracy < 45) estIdx = Math.max(0, estIdx - 1);
    const bandVi = ["Sơ cấp", "Sơ trung", "Trung cấp", "Trung–cao", "Cao cấp", "Rất cao"];

    const badges = [];
    if ((req.user.streakDays || 0) >= 7) badges.push("7-day-streak");
    if ((req.user.totalXp || 0) >= 1000) badges.push("xp-1000");
    if (mastered >= 50) badges.push("mastered-50");

    res.json({
      totalWords,
      wordsWithProgress: reviews.length,
      masteredApprox: mastered,
      accuracy,
      streak: req.user.streakDays || 0,
      totalXp: req.user.totalXp || 0,
      level: req.user.level,
      goal: req.user.goal,
      estimatedLevel: cefrOrder[estIdx],
      estimatedBandLabel: bandVi[estIdx],
      badges,
    });
  } catch (e) {
    next(e);
  }
}

export async function activity(req, res, next) {
  try {
    const from = req.query.from ? new Date(req.query.from) : new Date(Date.now() - 30 * 86400000);
    const to = req.query.to ? new Date(req.query.to) : new Date();

    const reviews = await Review.find({
      userId: req.userId,
      lastReviewAt: { $gte: from, $lte: to },
    }).select("lastReviewAt");

    const byDay = new Map();
    for (const r of reviews) {
      if (!r.lastReviewAt) continue;
      const k = r.lastReviewAt.toISOString().slice(0, 10);
      byDay.set(k, (byDay.get(k) || 0) + 1);
    }

    const points = [...byDay.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date, count }));

    res.json({ points });
  } catch (e) {
    next(e);
  }
}

export async function retention(req, res, next) {
  try {
    const from = req.query.from ? new Date(req.query.from) : new Date(Date.now() - 30 * 86400000);
    const to = req.query.to ? new Date(req.query.to) : new Date();

    const reviews = await Review.find({
      userId: req.userId,
      lastReviewAt: { $gte: from, $lte: to },
    }).select("lastReviewAt repetitions intervalDays");

    const byDay = new Map();
    for (const r of reviews) {
      if (!r.lastReviewAt) continue;
      const k = r.lastReviewAt.toISOString().slice(0, 10);
      if (!byDay.has(k)) byDay.set(k, { total: 0, strong: 0 });
      const b = byDay.get(k);
      b.total += 1;
      if (r.repetitions >= 2 && r.intervalDays >= 3) b.strong += 1;
    }

    const points = [...byDay.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, v]) => ({
        date,
        rate: v.total ? Math.round((v.strong / v.total) * 1000) / 10 : 0,
        reviews: v.total,
      }));

    res.json({ points });
  } catch (e) {
    next(e);
  }
}

/** Leaderboard: top XP toàn hệ thống (community) */
export async function leaderboard(req, res, next) {
  try {
    const limit = Math.max(1, Math.min(20, Number(req.query.limit) || 10));
    const users = await (await import("../models/User.js")).User.find({})
      .sort({ totalXp: -1 })
      .limit(limit)
      .select("name totalXp streakDays level goal");

    res.json({
      top: users.map((u) => ({
        name: u.name,
        totalXp: u.totalXp || 0,
        streak: u.streakDays || 0,
        level: u.level,
        goal: u.goal,
      })),
    });
  } catch (e) {
    next(e);
  }
}

/** Leaderboard cá nhân: tuần này vs tuần trước (tự đua top) */
export async function leaderboardSelf(req, res, next) {
  try {
    const now = new Date();
    const day = now.getUTCDay(); // 0..6
    const startThisWeek = new Date(now);
    startThisWeek.setUTCDate(now.getUTCDate() - day);
    startThisWeek.setUTCHours(0, 0, 0, 0);

    const startLastWeek = new Date(startThisWeek);
    startLastWeek.setUTCDate(startThisWeek.getUTCDate() - 7);
    const endLastWeek = new Date(startThisWeek);

    const uid = new mongoose.Types.ObjectId(req.userId);
    const [revThis, revLast, gameThis, gameLast] = await Promise.all([
      Review.countDocuments({ userId: req.userId, lastReviewAt: { $gte: startThisWeek } }),
      Review.countDocuments({ userId: req.userId, lastReviewAt: { $gte: startLastWeek, $lt: endLastWeek } }),
      GameScore.aggregate([
        { $match: { userId: uid, createdAt: { $gte: startThisWeek } } },
        { $group: { _id: null, xp: { $sum: "$xpEarned" } } },
      ]).catch(() => []),
      GameScore.aggregate([
        { $match: { userId: uid, createdAt: { $gte: startLastWeek, $lt: endLastWeek } } },
        { $group: { _id: null, xp: { $sum: "$xpEarned" } } },
      ]).catch(() => []),
    ]);

    res.json({
      thisWeek: { reviews: revThis, gameXp: gameThis?.[0]?.xp || 0 },
      lastWeek: { reviews: revLast, gameXp: gameLast?.[0]?.xp || 0 },
    });
  } catch (e) {
    next(e);
  }
}
