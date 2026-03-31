/**
 * Nạp dữ liệu mẫu vào MongoDB từ data/seed.json
 *
 * Chạy: npm run seed
 * Ghi đè user + toàn bộ bộ từ của email đó: npm run seed -- --force
 * Chỉ 4 bộ 200 từ (không nạp bộ nhỏ trong seed.json): npm run seed -- --force --only-200
 *
 * Yêu cầu: MongoDB đang chạy, file server/.env có MONGODB_URI (hoặc mặc định localhost)
 */
import "dotenv/config";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import mongoose from "mongoose";
import { User } from "../src/models/User.js";
import { VocabSet } from "../src/models/Set.js";
import { Word } from "../src/models/Word.js";
import { Review } from "../src/models/Review.js";
import { GameScore } from "../src/models/GameScore.js";
import { LINES } from "../data/vocab200-lines.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const SEED_FILE = join(ROOT, "data", "seed.json");
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/minlish";
const force = process.argv.includes("--force");
/** Chỉ nạp 200 từ lõi (4 bộ), bỏ qua các bộ trong seed.json */
const only200 = process.argv.includes("--only-200");

function loadJson() {
  const raw = readFileSync(SEED_FILE, "utf8");
  return JSON.parse(raw);
}

/** 200 từ từ vocab200-lines.mjs → 4 bộ × 50 */
function lineToWord(line) {
  const parts = line.split("|");
  if (parts.length < 3) {
    throw new Error(`Dòng seed không hợp lệ (cần term|meaning|example): ${line.slice(0, 80)}`);
  }
  const term = parts[0].trim();
  const meaning = parts[1].trim();
  const example = parts.slice(2).join("|").trim();
  return {
    term,
    pronunciation: "",
    meaning,
    example,
    collocations: "",
    relatedWords: "",
    notes: "",
  };
}

function buildVocabulary200Sets() {
  const take = Math.min(200, LINES.length);
  if (take < 200) {
    console.warn(`Cảnh báo: chỉ có ${LINES.length} dòng trong vocab200-lines.mjs (cần ≥ 200).`);
  }
  const words = LINES.slice(0, take).map(lineToWord);
  const chunk = 50;
  const meta = [
    { title: "200 từ lõi — phần 1/4", description: "Từ học thuật & nền tảng (50 từ)", ord: 1 },
    { title: "200 từ lõi — phần 2/4", description: "Phát triển ý & văn phong trung cấp (50)", ord: 2 },
    { title: "200 từ lõi — phần 3/4", description: "Tiếp nối B1–B2 (50)", ord: 3 },
    { title: "200 từ lõi — phần 4/4", description: "Hoàn tất bộ 200 từ (50)", ord: 4 },
  ];
  return meta.map((m, i) => ({
    title: m.title,
    description: m.description,
    tags: ["Core200", "B1-B2"],
    words: words.slice(i * chunk, (i + 1) * chunk),
  }));
}

async function removeUserData(email) {
  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user) return;

  const setIds = await VocabSet.find({ ownerId: user._id }).distinct("_id");
  const wordIds = await Word.find({ setId: { $in: setIds } }).distinct("_id");

  await Review.deleteMany({ userId: user._id });
  await GameScore.deleteMany({ userId: user._id });
  await Word.deleteMany({ setId: { $in: setIds } });
  await VocabSet.deleteMany({ ownerId: user._id });
  await User.deleteOne({ _id: user._id });

  console.log(`Đã xóa dữ liệu cũ của ${email}`);
}

async function main() {
  const data = loadJson();
  const { user: u, sets } = data;

  if (!u?.email || !u?.password || !u?.name) {
    console.error("seed.json thiếu user.email / password / name");
    process.exit(1);
  }

  await mongoose.connect(MONGODB_URI);
  console.log("Đã kết nối MongoDB:", MONGODB_URI);

  const exists = await User.findOne({ email: u.email.toLowerCase().trim() });
  if (exists && !force) {
    console.log(
      `User "${u.email}" đã tồn tại. Chạy lại với --force để xóa user này và nạp lại (kèm 200 từ lõi).`
    );
    console.log('Hoặc chỉ cập nhật từ cho user khác: sửa email trong seed.json rồi chạy --force.');
    await mongoose.disconnect();
    process.exit(0);
  }

  if (exists) await removeUserData(u.email);

  const user = new User({
    email: u.email,
    name: u.name,
    goal: u.goal || "General",
    level: u.level || "A2",
    dailyNewWords: u.dailyNewWords ?? 10,
  });
  await user.setPassword(u.password);
  await user.save();
  console.log("Tạo user:", u.email);

  const baseSets = only200 ? [] : sets || [];
  const vocab200Sets = buildVocabulary200Sets();
  const merged = [...baseSets, ...vocab200Sets];

  let totalWords = 0;
  for (const s of merged) {
    const setDoc = await VocabSet.create({
      title: s.title,
      description: s.description || "",
      tags: Array.isArray(s.tags) ? s.tags : [],
      ownerId: user._id,
    });
    const n = s.words?.length || 0;
    totalWords += n;
    console.log(`  Bộ: ${s.title} (${n} từ)`);

    for (const w of s.words || []) {
      await Word.create({
        setId: setDoc._id,
        term: w.term,
        pronunciation: w.pronunciation || "",
        meaning: w.meaning,
        example: w.example || "",
        collocations: w.collocations || "",
        relatedWords: w.relatedWords || "",
        notes: w.notes || "",
      });
    }
  }

  await mongoose.disconnect();
  const coreCount = vocab200Sets.reduce((acc, s) => acc + (s.words?.length || 0), 0);
  console.log(`\nTổng số từ đã nạp: ${totalWords} (gồm ${coreCount} từ trong bốn bộ Core200).`);
  console.log("\nXong. Đăng nhập app bằng:");
  console.log("  Email:   ", u.email);
  console.log("  Password:", u.password);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
