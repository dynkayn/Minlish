import mongoose from "mongoose";

const gameScoreSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    setId: { type: mongoose.Schema.Types.ObjectId, ref: "VocabSet", required: true },
    gameType: { type: String, enum: ["match", "fillblank", "scramble", "anagram", "picture"], required: true },
    score: { type: Number, required: true },
    xpEarned: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const GameScore = mongoose.model("GameScore", gameScoreSchema);
