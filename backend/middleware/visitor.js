const crypto = require("crypto");

const VISITOR_COOKIE = "countrycharm.visitor";
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

// Reads the anonymous visitor ID, ignoring anything that is not one of ours.
function getVisitorId(req) {
  const id = req.cookies[VISITOR_COOKIE];
  return typeof id === "string" && UUID.test(id) ? id : null;
}

// Gives the visitor an ID the first time they react or report.
// This stops casual repeat votes. Clearing cookies gets around it; only accounts can fix that.
function ensureVisitor(req, res, next) {
  req.visitorId = getVisitorId(req);
  if (!req.visitorId) {
    req.visitorId = crypto.randomUUID();
    res.cookie(VISITOR_COOKIE, req.visitorId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 365 * 24 * 60 * 60 * 1000,
    });
  }
  next();
}

module.exports = { getVisitorId, ensureVisitor };
