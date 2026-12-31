const crypto = require("crypto");
const session = require("express-session");
const { MongoStore } = require("connect-mongo");
const mongoose = require("mongoose");

const isProduction = process.env.NODE_ENV === "production";
const SESSION_COOKIE = "countrycharm.sid";
const cookieOptions = {
  httpOnly: true, // JavaScript cannot read the cookie
  sameSite: "lax", // Other sites cannot send it with their POST or PATCH requests
  // HTTPS only in production. Docker runs on http://localhost, so it leaves NODE_ENV unset.
  secure: isProduction,
  maxAge: 8 * 60 * 60 * 1000,
};

function getSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  if (isProduction) throw new Error("SESSION_SECRET is required in production");
  console.warn("SESSION_SECRET is not set; logins will be lost when the API restarts");
  return crypto.randomBytes(32).toString("hex");
}

// Sessions live in MongoDB because Redis is optional in this project.
// Call this after mongoose has connected.
function createSessionMiddleware() {
  return session({
    name: SESSION_COOKIE,
    secret: getSecret(),
    resave: false,
    saveUninitialized: false, // Visitors who never log in get no cookie
    cookie: cookieOptions,
    store: MongoStore.create({
      client: mongoose.connection.getClient(),
      touchAfter: 60 * 60, // Refresh the expiry at most once an hour, not on every request
    }),
  });
}

module.exports = { SESSION_COOKIE, cookieOptions, createSessionMiddleware };
