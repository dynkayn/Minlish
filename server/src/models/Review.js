import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    wordId: { type: mongoose.Schema.Types.ObjectId, ref: "Word", required: true, index: true },
    easinessFactor: { type: Number, default: 2.5, min: 1.3 },
    intervalDays: { type: Number, default: 0 },
    repetitions: { type: Number, default: 0 },
    lastReviewAt: { type: Date },
    nextReviewAt: { type: Date },
    correctCount: { type: Number, default: 0 },
    totalAttempts: { type: Number, default: 0 },
  },
  { timestamps: true }
);

reviewSchema.index({ userId: 1, wordId: 1 }, { unique: true });
reviewSchema.index({ userId: 1, nextReviewAt: 1 });

export const Review = mongoose.model("Review", reviewSchema);
