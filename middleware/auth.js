const User = require("../models/User");

// Loads the user on every request, so removing someone's role takes effect at once.
async function requireModerator(req, res, next) {
  const user = req.session.userId ? await User.findById(req.session.userId).lean() : null;
  if (!user) return res.status(401).json({ error: "Please log in" });
  if (!["moderator", "admin"].includes(user.role)) {
    return res.status(403).json({ error: "You do not have access to moderation" });
  }
  req.user = user;
  next();
}

module.exports = { requireModerator };
