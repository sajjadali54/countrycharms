// Redis only speeds things up: every function here logs a cache problem and carries on.

async function readCache(redis, key) {
  if (!redis?.isReady) return null;
  try {
    const cached = await redis.get(key);
    return cached ? JSON.parse(cached) : null;
  } catch (error) {
    console.error("Failed to read cache:", error.message);
    return null;
  }
}

async function writeCache(redis, key, value) {
  if (!redis?.isReady) return;
  try {
    await redis.set(key, JSON.stringify(value), {
      EX: Number(process.env.REDIS_CACHE_TTL) || 60,
    });
  } catch (error) {
    console.error("Failed to write cache:", error.message);
  }
}

async function invalidatePostCache(redis) {
  if (!redis?.isReady) return;
  try {
    // Each iteration yields a batch of keys, which can be empty.
    for await (const keys of redis.scanIterator({ MATCH: "posts:*", COUNT: 100 })) {
      if (keys.length) await redis.del(keys);
    }
  } catch (error) {
    console.error("Failed to invalidate post cache:", error.message);
  }
}

module.exports = { readCache, writeCache, invalidatePostCache };
