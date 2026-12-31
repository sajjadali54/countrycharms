const express = require("express");
const { rateLimit } = require("express-rate-limit");
const User = require("../models/User");
const { hashPassword, verifyPassword } = require("../utils/password");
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

// Checked when the email is unknown, so both cases take equally long to answer.
const dummyHash = hashPassword("no-such-user");

const publicUser = (user) => ({ email: user.email, role: user.role });

router.post("/login", loginLimiter, async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== "string" || typeof password !== "string" || password.length > 200) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+passwordHash");
  const valid = await verifyPassword(password, user ? user.passwordHash : await dummyHash);
  if (!user || !valid) return res.status(401).json({ error: "Incorrect email or password" });

  // A fresh session ID at login prevents session fixation.
  await new Promise((resolve, reject) => {
    req.session.regenerate((error) => (error ? reject(error) : resolve()));
  });
  req.session.userId = user.id;
  res.json({ user: publicUser(user) });
});

router.get("/me", async (req, res) => {
  const user = req.session.userId ? await User.findById(req.session.userId).lean() : null;
  res.json({ user: user ? publicUser(user) : null });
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
