const { createClient } = require("redis");

// In-memory fallback
const memoryStore = new Map();

const memoryClient = {
  isOpen: true,
  on: () => {},
  get: async (key) => memoryStore.get(key) || null,
  set: async (key, value, opts) => {
    const ttl = opts && opts.EX ? opts.EX * 1000 : null;
    memoryStore.set(key, value);
    if (ttl) {
      setTimeout(() => memoryStore.delete(key), ttl);
    }
    return "OK";
  },
  del: async (key) => { memoryStore.delete(key); return 1; },
  quit: async () => { memoryStore.clear(); },
};

let client = memoryClient;
let initialized = false;

async function initRedis() {
  if (initialized) return client;
  initialized = true;

  const redisUrl = process.env.REDIS_URL;
  if (!redisUrl) {
    console.log("ℹ️ No REDIS_URL set, using in-memory store");
    return client;
  }

  try {
    const redisClient = createClient({
      url: redisUrl,
      socket: {
        reconnectStrategy: (retries) => {
          if (retries > 3) return false;
          return Math.min(retries * 100, 2000);
        },
      },
    });

    redisClient.on("error", (err) => {
      console.error("❌ Redis error:", err.message);
    });

    await redisClient.connect();
    console.log("✅ Redis connected");
    client = redisClient;
  } catch (err) {
    console.error("❌ Redis unavailable, using in-memory store");
    client = memoryClient;
  }

  return client;
}

// Initialize on load
initRedis();

module.exports = client;
