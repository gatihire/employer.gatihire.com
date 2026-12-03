import { Ratelimit } from "@upstash/ratelimit"
import { redis } from "./redis"

const allowAll = { limit: async (_k: string) => ({ success: true }) }
const make = (n: number, window: `${number} ${"s" | "m" | "h"}`, prefix: string) =>
  redis ? new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(n, window), prefix }) : allowAll

/** Login code requests: per email and per IP. */
export const codeRequestByEmailRL = make(5, "1 h", "emp_code_email")
export const codeRequestByIpRL = make(20, "1 h", "emp_code_ip")
/** Code verification attempts per IP (per-code attempts are also capped in the DB). */
export const codeVerifyByIpRL = make(30, "15 m", "emp_code_verify")
/** General API use per signed-in contact. */
export const apiRL = make(120, "1 m", "emp_api")
/** Decisions per contact. */
export const decisionRL = make(40, "1 m", "emp_decide")
