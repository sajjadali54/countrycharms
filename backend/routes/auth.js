const express = require("express");
const { rateLimit } = require("express-rate-limit");
const User = require("../models/User");
const { hashPassword, verifyPassword } = require("../utils/password");
const { EMAIL_PATTERN } = require("../utils/validatePost");
const { SESSION_COOKIE, cookieOptions } = require("../middleware/session");

const router = express.Router();

// Only failed attempts count, so normal use never locks a moderator out.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { error: "Too many failed logins. Please try again later." },
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many new accounts. Please try again later." },
});

// Checked when the email is unknown, so both cases take equally long to answer.
const dummyHash = hashPassword("no-such-user");

const publicUser = (user) => ({ email: user.email, alias: user.alias, role: user.role });

// A fresh session ID at login prevents session fixation.
async function startSession(req, user) {
  await new Promise((resolve, reject) => {
    req.session.regenerate((error) => (error ? reject(error) : resolve()));
  });
  req.session.userId = user.id;
}

router.post("/register", registerLimiter, async (req, res) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (email.length > 120 || !EMAIL_PATTERN.test(email)) {
    return res.status(400).json({ error: "Please enter a valid email" });
  }
  if (password.length < 8 || password.length > 200) {
    return res.status(400).json({ error: "Password must be at least 8 characters" });
  }
  if (await User.exists({ email })) {
    return res.status(409).json({ error: "An account with this email already exists" });
  }

  const user = await User.create({ email, passwordHash: await hashPassword(password) });
  await startSession(req, user);
  res.status(201).json({ user: publicUser(user) });
});

router.post("/login", loginLimiter, async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== "string" || typeof password !== "string" || password.length > 200) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+passwordHash");
  const valid = await verifyPassword(password, user ? user.passwordHash : await dummyHash);
  if (!user || !valid) return res.status(401).json({ error: "Incorrect email or password" });

  if (user.$isDefault("alias")) await user.save(); // Older accounts get their alias here
  await startSession(req, user);
  res.json({ user: publicUser(user) });
});

router.get("/me", (req, res) => {
  res.json({ user: req.user ? publicUser(req.user) : null });
});

router.post("/logout", async (req, res) => {
  await new Promise((resolve, reject) => {
    req.session.destroy((error) => (error ? reject(error) : resolve()));
  });
  const { maxAge, ...options } = cookieOptions;
  res.clearCookie(SESSION_COOKIE, options);
  res.status(204).end();
});

module.exports = router;
