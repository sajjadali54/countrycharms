require("dotenv").config();

const express = require("express");
const cors = require("cors");
const fs = require("fs");
const mongoose = require("mongoose");
const path = require("path");
const { createClient } = require("redis");
const postsRouter = require("./routes/posts");

const app = express();
const port = Number(process.env.PORT) || 5000;
const allowedOrigins = (process.env.CORS_ORIGINS || "http://localhost:3000")
  .split(",")
  .map((origin) => origin.trim());

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      callback(new Error("CORS origin is not allowed"));
    },
  })
);
app.use(express.json({ limit: "7mb" }));
fs.mkdirSync(path.join(__dirname, "uploads"), { recursive: true });
app.use(
  "/uploads",
  express.static(path.join(__dirname, "uploads"), {
    setHeaders(res) {
      res.setHeader("X-Content-Type-Options", "nosniff");
    },
  })
);
app.use("/api/posts", postsRouter);

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    mongo: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    redis: app.locals.redis?.isReady ? "connected" : "disconnected",
  });
});

app.use((error, _req, res, _next) => {
  console.error(error);
  if (error.name === "ValidationError") {
    return res.status(400).json({ error: "Validation failed", details: error.errors });
  }
  if (error.code === 11000) {
    return res.status(409).json({ error: "A post with this id already exists" });
  }
  if (error.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ error: "Image must be 5MB or smaller" });
  }
  res.status(error.status || 500).json({ error: error.message || "Internal server error" });
});

async function start() {
  const redis = createClient({
    url: process.env.REDIS_URL || "redis://127.0.0.1:6379",
    socket: { reconnectStrategy: false },
  });
  redis.on("error", (error) => console.error("Redis error:", error.message));
  app.locals.redis = redis;

  try {
    await mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/countrycharm");
    try {
      await redis.connect();
    } catch (error) {
      console.warn("Redis unavailable; API will run without cache:", error.message);
    }
    app.listen(port, () => {
      console.log(`Country Charm API listening on http://localhost:${port}`);
    });
  } catch (error) {
    console.error("Startup failed:", error);
    await mongoose.disconnect();
    if (redis.isOpen) await redis.quit();
    process.exit(1);
  }
}

start();
