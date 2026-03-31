import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, default: "" },
    name: { type: String, required: true, trim: true },
    goal: { type: String, default: "General", trim: true },
    level: { type: String, default: "A2", enum: ["A1", "A2", "B1", "B2", "C1", "C2"] },
    dailyNewWords: { type: Number, default: 10, min: 1, max: 100 },
    lastStudyDate: { type: Date },
    streakDays: { type: Number, default: 0 },
    totalXp: { type: Number, default: 0 },
    notifyEmail: { type: Boolean, default: false },
    notifyPush: { type: Boolean, default: false },
    reminderHour: { type: Number, default: 9, min: 0, max: 23 },
  },
  { timestamps: true }
);

userSchema.methods.setPassword = async function setPassword(plain) {
  this.passwordHash = await bcrypt.hash(plain, 10);
};

userSchema.methods.checkPassword = function checkPassword(plain) {
  if (!this.passwordHash) return false;
  return bcrypt.compare(plain, this.passwordHash);
};

userSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    email: this.email,
    name: this.name,
    goal: this.goal,
    level: this.level,
    dailyNewWords: this.dailyNewWords,
    streakDays: this.streakDays,
    totalXp: this.totalXp,
    notifyEmail: this.notifyEmail,
    notifyPush: this.notifyPush,
    reminderHour: this.reminderHour,
    createdAt: this.createdAt,
  };
};

export const User = mongoose.model("User", userSchema);
