const crypto = require('node:crypto');
const { metric } = require('@vercel/functions');

const cleanupStates = new WeakMap();
const cleanupIntervalMs = 5 * 60 * 1000;

function createPostgresRateLimitStore(pool, secret, namespace) {
  if (!pool || typeof pool.query !== 'function') {
    throw new TypeError('A PostgreSQL pool is required for shared rate limits.');
  }
  if (typeof secret !== 'string' || secret.length < 32) {
    throw new Error('A 32-character HASH_PEPPER is required for shared rate limits.');
  }
  if (typeof namespace !== 'string' || namespace.length === 0) {
    throw new Error('A unique namespace is required for each shared rate limit.');
  }

  let windowMs;
  let cleanupState = cleanupStates.get(pool);
  if (!cleanupState) {
    cleanupState = { lastCleanupAt: 0, promise: null };
    cleanupStates.set(pool, cleanupState);
  }

  function hashKey(key) {
    return crypto.createHmac('sha256', secret)
      .update(`${namespace}:${key}`)
      .digest('hex');
  }

  async function cleanupExpiredKeys() {
    if (Date.now() - cleanupState.lastCleanupAt < cleanupIntervalMs) return;
    if (!cleanupState.promise) {
      const startedAt = performance.now();
      cleanupState.promise = pool.query(
        'DELETE FROM public.api_rate_limits WHERE expires_at <= now()',
      ).then(() => {
        cleanupState.lastCleanupAt = Date.now();
        metric('boses.rate_limit.cleanup', 1, { outcome: 'success' });
        metric('boses.rate_limit.cleanup_duration_ms', performance.now() - startedAt, {
          outcome: 'success',
        });
      }).catch((error) => {
        metric('boses.rate_limit.cleanup', 1, { outcome: 'error' });
        metric('boses.rate_limit.cleanup_duration_ms', performance.now() - startedAt, {
          outcome: 'error',
        });
        throw error;
      }).finally(() => {
        cleanupState.promise = null;
      });
    }
    await cleanupState.promise;
  }

  return {
    localKeys: false,
    prefix: `${namespace}:`,

    init(options) {
      windowMs = options.windowMs;
    },

    async increment(key) {
      if (!Number.isFinite(windowMs) || windowMs <= 0) {
        throw new Error('The PostgreSQL rate-limit store has not been initialized.');
      }
      await cleanupExpiredKeys();
      const result = await pool.query(
        `INSERT INTO public.api_rate_limits AS current_limit (
           key_hash, hit_count, expires_at
         )
         VALUES (
           $1,
           1,
           now() + ($2::double precision * interval '1 millisecond')
         )
         ON CONFLICT (key_hash) DO UPDATE
         SET hit_count = CASE
               WHEN current_limit.expires_at <= now() THEN 1
               ELSE current_limit.hit_count + 1
             END,
             expires_at = CASE
               WHEN current_limit.expires_at <= now()
                 THEN now() + ($2::double precision * interval '1 millisecond')
               ELSE current_limit.expires_at
             END
         RETURNING hit_count, expires_at`,
        [hashKey(key), windowMs],
      );
      return {
        totalHits: Number(result.rows[0].hit_count),
        resetTime: new Date(result.rows[0].expires_at),
      };
    },

    async decrement(key) {
      await pool.query(
        `UPDATE public.api_rate_limits
         SET hit_count = GREATEST(0, hit_count - 1)
         WHERE key_hash = $1`,
        [hashKey(key)],
      );
    },

    async resetKey(key) {
      await pool.query(
        'DELETE FROM public.api_rate_limits WHERE key_hash = $1',
        [hashKey(key)],
      );
    },
  };
}

module.exports = createPostgresRateLimitStore;
