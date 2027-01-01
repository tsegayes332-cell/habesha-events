const crypto = require('crypto');
const { MemoryStore } = require('express-rate-limit');

// Counters live in the database so every server instance (Vercel runs many) shares them.
// Keys are hashed: they are built from IP and email addresses.
const hashKey = (key) => crypto.createHmac('sha256', process.env.JWT_SECRET).update(`rate:${key}`).digest('hex');

// Adds one hit to a counter and returns its total for the current window.
async function hitCounter(prisma, key, windowMs) {
  const now = Date.now();
  const resetAt = now + windowMs;
  const rows = await prisma.$queryRaw`
    INSERT INTO "RateLimit" ("key", "hits", "reset_at_ms") VALUES (${hashKey(key)}, 1, ${resetAt}::bigint)
    ON CONFLICT ("key") DO UPDATE SET
      "hits" = CASE WHEN "RateLimit"."reset_at_ms" <= ${now}::bigint THEN 1 ELSE "RateLimit"."hits" + 1 END,
      "reset_at_ms" = CASE WHEN "RateLimit"."reset_at_ms" <= ${now}::bigint THEN ${resetAt}::bigint ELSE "RateLimit"."reset_at_ms" END
    RETURNING "hits", "reset_at_ms"`;
  return { totalHits: Number(rows[0].hits), resetTime: new Date(Number(rows[0].reset_at_ms)) };
}

const deleteExpiredCounters = (prisma) =>
  prisma.rateLimit.deleteMany({ where: { reset_at_ms: { lt: BigInt(Date.now()) } } });

// express-rate-limit store backed by the database. If the database can't be reached it
// counts in memory instead, so protection never switches off completely.
class DbRateLimitStore {
  constructor(prisma, prefix) {
    this.prisma = prisma;
    this.prefix = prefix;
    this.localKeys = false;
    this.fallback = new MemoryStore();
  }

  init(options) {
    this.windowMs = options.windowMs;
    this.fallback.init(options);
  }

  async increment(key) {
    try {
      return await hitCounter(this.prisma, `${this.prefix}:${key}`, this.windowMs);
    } catch (err) {
      console.error('Shared rate limit unavailable, counting in memory:', err.message);
      return this.fallback.increment(key);
    }
  }

  async decrement(key) {
    await this.prisma.rateLimit.updateMany({
      where: { key: hashKey(`${this.prefix}:${key}`), hits: { gt: 0 } },
      data: { hits: { decrement: 1 } },
    });
  }

  async resetKey(key) {
    await this.prisma.rateLimit.deleteMany({ where: { key: hashKey(`${this.prefix}:${key}`) } });
  }
}

module.exports = { DbRateLimitStore, hitCounter, deleteExpiredCounters };
