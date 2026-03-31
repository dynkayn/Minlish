import { User } from "../models/User.js";
import { signToken } from "../middleware/auth.js";

const MIN_PASSWORD = 8;

export async function register(req, res, next) {
  try {
    const { email, password, name } = req.body || {};
    if (!email || !password || !name) {
      return res.status(400).json({
        error: { code: "VALIDATION", message: "email, password, name required" },
      });
    }
    if (String(password).length < MIN_PASSWORD) {
      return res.status(400).json({
        error: { code: "VALIDATION", message: `password min ${MIN_PASSWORD} chars` },
      });
    }
    const exists = await User.findOne({ email: String(email).toLowerCase() });
    if (exists) {
      return res.status(409).json({ error: { code: "DUPLICATE", message: "Email taken" } });
    }
    const user = new User({ email, name });
    await user.setPassword(password);
    await user.save();
    const token = signToken(user);
    res.status(201).json({
      userId: user._id.toString(),
      token,
      profile: user.toPublicJSON(),
    });
  } catch (e) {
    next(e);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({
        error: { code: "VALIDATION", message: "email and password required" },
      });
    }
    const user = await User.findOne({ email: String(email).toLowerCase() });
    if (!user || !(await user.checkPassword(password))) {
      return res.status(401).json({ error: { code: "AUTH", message: "Invalid credentials" } });
    }
    const token = signToken(user);
    res.json({ token, profile: user.toPublicJSON() });
  } catch (e) {
    next(e);
  }
}
