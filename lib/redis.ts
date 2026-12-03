import { Redis } from "@upstash/redis"

export const redis = (() => {
  const url = process.env.UPSTASH_REDIS_REST_URL
  const token = process.env.UPSTASH_REDIS_REST_TOKEN
  if (!url || !token) return null
  try {
    return new Redis({ url, token })
  } catch {
    return null
  }
})()

/** JSON cache that never throws: Redis is an optimisation, not a dependency. */
export const cache = {
  async get<T>(key: string): Promise<T | null> {
    if (!redis) return null
    try {
      return ((await redis.get(key)) as T) ?? null
    } catch {
      return null
    }
  },
  async set(key: string, value: unknown, ttlSeconds = 60) {
    if (!redis) return
    try {
      await redis.set(key, value, { ex: ttlSeconds })
    } catch {}
  },
}
