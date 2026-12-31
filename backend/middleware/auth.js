const User = require("../models/User");

// Loads the user on every request, so removing someone's role takes effect at once.
async function loadUser(req, _res, next) {
  req.user = req.session.userId ? await User.findById(req.session.userId).lean() : null;
  next();
}

function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: "Please log in" });
  next();
}

function requireModerator(req, res, next) {
  if (!req.user) return res.status(401).json({ error: "Please log in" });
  if (!["moderator", "admin"].includes(req.user.role)) {
    return res.status(403).json({ error: "You do not have access to moderation" });
  }
  next();
}

module.exports = { loadUser, requireUser, requireModerator };
