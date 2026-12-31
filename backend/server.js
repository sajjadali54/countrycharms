require("dotenv").config();

const mongoose = require("mongoose");
const { createClient } = require("redis");
const createApp = require("./app");
const { insertDemoDataIfEmpty } = require("./data/demo");
const { addMissingScores } = require("./utils/scores");

const port = Number(process.env.PORT) || 5000;

async function start() {
  const redis = createClient({
    url: process.env.REDIS_URL || "redis://127.0.0.1:6379",
    socket: { reconnectStrategy: false },
  });
  redis.on("error", (error) => console.error("Redis error:", error.message));

  try {
    await mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/countrycharm");
    try {
      await redis.connect();
    } catch (error) {
      console.warn("Redis unavailable; API will run without cache:", error.message);
    }
    if (process.env.DEMO_DATA === "true") await insertDemoDataIfEmpty();
    await addMissingScores();
    createApp({ redis }).listen(port, () => {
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
