import { Router } from "express";
import multer from "multer";
import { authRequired, loadUser } from "../middleware/auth.js";
import * as auth from "../controllers/authController.js";
import * as user from "../controllers/userController.js";
import * as sets from "../controllers/setController.js";
import * as words from "../controllers/wordController.js";
import * as review from "../controllers/reviewController.js";
import * as stats from "../controllers/statsController.js";
import * as io from "../controllers/importExportController.js";
import * as games from "../controllers/gameController.js";
import * as notif from "../controllers/notificationController.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
});

const router = Router();

router.post("/auth/register", auth.register);
router.post("/auth/login", auth.login);

const authed = [authRequired, loadUser];
router.get("/users/me", authed, user.getMe);
router.put("/users/me", authed, user.updateMe);
router.put("/users/me/password", authed, user.changePassword);
router.get("/users/profile", authed, user.getMe);
router.put("/users/profile", authed, user.updateMe);

router.get("/sets", authed, sets.listSets);
router.post("/sets", authed, sets.createSet);
router.get("/sets/:setId", authed, sets.getSet);
router.put("/sets/:setId", authed, sets.updateSet);
router.delete("/sets/:setId", authed, sets.deleteSet);

router.post("/sets/:setId/words", authed, words.addWord);
router.delete("/sets/:setId/words", authed, words.deleteAllWordsInSet);
router.put("/sets/:setId/words/:wordId", authed, words.updateWord);
router.delete("/sets/:setId/words/:wordId", authed, words.deleteWord);

router.post("/sets/:setId/import", authed, upload.single("file"), io.importCsv);
router.get("/sets/:setId/export", authed, io.exportCsv);

router.get("/review/daily-plan", authed, review.dailyPlan);
router.get("/review/next", authed, review.nextCard);
router.post("/review/answer", authed, review.submitAnswer);

router.get("/stats/summary", authed, stats.summary);
router.get("/stats/activity", authed, stats.activity);
router.get("/stats/retention", authed, stats.retention);
router.get("/stats/leaderboard", authed, stats.leaderboard);
router.get("/stats/leaderboard/self", authed, stats.leaderboardSelf);

router.get("/notifications/summary", authed, notif.summaryDue);

router.post("/games/match", authed, games.matchDeck);
router.post("/games/fillblank", authed, games.fillBlankQuestion);
router.post("/games/anagram", authed, games.anagramQuestion);
router.post("/games/anagram/check", authed, games.anagramCheck);
router.get("/games/picture", authed, games.pictureQuestion);
router.post("/games/picture/check", authed, games.pictureCheck);
router.post("/games/score", authed, games.recordGameScore);

export default router;
