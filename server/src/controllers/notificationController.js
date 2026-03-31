import { VocabSet } from "../models/Set.js";
import { Word } from "../models/Word.js";
import { Review } from "../models/Review.js";

function endOfUtcDay(d) {
  const x = new Date(d);
  x.setUTCHours(23, 59, 59, 999);
  return x;
}

function startOfUtcNextDay(d) {
  const x = new Date(d);
  x.setUTCDate(x.getUTCDate() + 1);
  x.setUTCHours(0, 0, 0, 0);
  return x;
}

/** Xem trước số thẻ đến hạn (để UI hiển thị + làm nền cho cron/email/push) */
export async function summaryDue(req, res, next) {
  try {
    const now = new Date();
    const todayEnd = endOfUtcDay(now);
    const tomorrowStart = startOfUtcNextDay(now);
    const tomorrowEnd = endOfUtcDay(tomorrowStart);

    const setIds = await VocabSet.find({ ownerId: req.userId }).distinct("_id");
    const wordIds = await Word.find({ setId: { $in: setIds } }).distinct("_id");

    const dueToday = await Review.countDocuments({
      userId: req.userId,
      wordId: { $in: wordIds },
      nextReviewAt: { $lte: todayEnd },
    });

    const dueTomorrow = await Review.countDocuments({
      userId: req.userId,
      wordId: { $in: wordIds },
      nextReviewAt: { $gt: todayEnd, $lte: tomorrowEnd },
    });

    const message =
      dueToday > 0
        ? `Hôm nay bạn có ${dueToday} thẻ cần ôn.`
        : dueTomorrow > 0
          ? `Ngày mai có ${dueTomorrow} thẻ sắp đến hạn.`
          : "Không có thẻ đến hạn hôm nay.";

    res.json({
      dueToday,
      dueTomorrow,
      message,
      preferences: {
        notifyEmail: req.user.notifyEmail ?? false,
        notifyPush: req.user.notifyPush ?? false,
        reminderHour: req.user.reminderHour ?? 9,
      },
    });
  } catch (e) {
    next(e);
  }
}

