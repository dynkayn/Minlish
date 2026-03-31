import mongoose from "mongoose";

const wordSchema = new mongoose.Schema(
  {
    setId: { type: mongoose.Schema.Types.ObjectId, ref: "VocabSet", required: true, index: true },
    term: { type: String, required: true, trim: true },
    pronunciation: { type: String, default: "", trim: true },
    meaning: { type: String, required: true, trim: true },
    example: { type: String, default: "", trim: true },
    collocations: { type: String, default: "", trim: true },
    relatedWords: { type: String, default: "", trim: true },
    notes: { type: String, default: "", trim: true },
  },
  { timestamps: true }
);

export const Word = mongoose.model("Word", wordSchema);
