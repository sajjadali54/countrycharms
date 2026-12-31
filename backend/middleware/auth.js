const User = require("../models/User");

async function loadUser(req, _res, next) {
  req.user = req.session.userId ? await User.findById(req.session.userId).lean() : null;
  next();
}

function requireUser(req, res, next) {
  if (!req.user) return res.status(401).json({ error: "Please log in" });
  next();
}

module.exports = { loadUser, requireUser };
