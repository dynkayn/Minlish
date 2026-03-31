import mongoose from "mongoose";

const setSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "", trim: true },
    tags: [{ type: String, trim: true }],
    ownerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  },
  { timestamps: true }
);

setSchema.index({ ownerId: 1, title: 1 });

export const VocabSet = mongoose.model("VocabSet", setSchema);
