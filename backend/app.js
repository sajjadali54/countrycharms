const express = require("express");
const cors = require("cors");
const fs = require("fs");
const helmet = require("helmet");
const mongoose = require("mongoose");
const { loadUser } = require("./middleware/auth");
const { createSessionMiddleware } = require("./middleware/session");
const { MAX_IMAGES, uploadDir } = require("./middleware/upload");
const accountRouter = require("./routes/account");
const authRouter = require("./routes/auth");
const discussionRouter = require("./routes/discussion");
const postsRouter = require("./routes/posts");

// Builds the Express app. Call this after mongoose has connected.
function createApp({ redis } = {}) {
  const app = express();
  app.locals.redis = redis;
  // In production the API sits behind one HTTPS proxy, which passes on the visitor's IP.
  if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);

  const allowedOrigins = (process.env.CORS_ORIGINS || "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim());

  // The React app is on another origin and must be allowed to show uploaded images.
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  // Requests from unknown websites stop here, which also protects against CSRF.
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
        const error = new Error("CORS origin is not allowed");
        error.status = 403;
        callback(error);
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: "100kb" }));

  fs.mkdirSync(uploadDir, { recursive: true });
  // Uploaded files never change, so browsers can keep them for a long time.
  app.use("/uploads", express.static(uploadDir, { maxAge: "30d", immutable: true }));

  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      mongo: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
      redis: redis?.isReady ? "connected" : "disconnected",
    });
  });
  // Visitors who are not logged in have no cookie, so this costs them no database lookup.
  app.use("/api", createSessionMiddleware(), loadUser);
  const noStore = (_req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  };
  app.use("/api/posts", postsRouter);
  app.use("/api/auth", noStore, authRouter);
  app.use("/api/account", noStore, accountRouter);
  app.use("/api", discussionRouter);

  app.use((_req, res) => res.status(404).json({ error: "Not found" }));

  app.use((error, _req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.code === 11000) {
      return res.status(409).json({ error: "Someone else saved at the same moment. Please try again." });
    }
    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(400).json({ error: "Image must be 5MB or smaller" });
    }
    if (["LIMIT_FILE_COUNT", "LIMIT_UNEXPECTED_FILE"].includes(error.code)) {
      return res.status(400).json({ error: `You can add up to ${MAX_IMAGES} photos` });
    }
    if (error.name === "MulterError") {
      return res.status(400).json({ error: "Invalid upload" });
    }
    const status = error.status || 500;
    if (status < 500) return res.status(status).json({ error: error.message });
    // Internal details go to the log, never to the visitor.
    console.error(error);
    res.status(500).json({ error: "Internal server error" });
  });

  return app;
}

module.exports = createApp;
