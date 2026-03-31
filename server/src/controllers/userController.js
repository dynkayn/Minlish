export function getMe(req, res) {
  res.json({ profile: req.user.toPublicJSON() });
}

export async function updateMe(req, res, next) {
  try {
    const { name, goal, level, dailyNewWords, notifyEmail, notifyPush, reminderHour } = req.body || {};
    if (name != null) req.user.name = String(name).trim();
    if (goal != null) req.user.goal = String(goal).trim();
    if (level != null) req.user.level = level;
    if (dailyNewWords != null) {
      const n = Number(dailyNewWords);
      if (n >= 1 && n <= 100) req.user.dailyNewWords = n;
    }
    if (notifyEmail != null) req.user.notifyEmail = Boolean(notifyEmail);
    if (notifyPush != null) req.user.notifyPush = Boolean(notifyPush);
    if (reminderHour != null) {
      const h = Number(reminderHour);
      if (h >= 0 && h <= 23) req.user.reminderHour = h;
    }
    await req.user.save();
    res.json({ profile: req.user.toPublicJSON() });
  } catch (e) {
    next(e);
  }
}

export async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        error: { code: "VALIDATION", message: "currentPassword and newPassword required" },
      });
    }
    if (String(newPassword).length < 8) {
      return res.status(400).json({
        error: { code: "VALIDATION", message: "newPassword min 8 chars" },
      });
    }
    if (!(await req.user.checkPassword(currentPassword))) {
      return res.status(403).json({ error: { code: "AUTH", message: "Wrong current password" } });
    }
    await req.user.setPassword(newPassword);
    await req.user.save();
    res.json({ success: true });
  } catch (e) {
    next(e);
  }
}
