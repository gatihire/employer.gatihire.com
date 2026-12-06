/**
 * "Request a new role" from the employer portal (decided 6 Dec): it becomes a
 * draft (inactive) job in admin tagged source=client_portal; HR completes the
 * JD and publishes. Nothing goes public without HR. Pure (tested).
 */
export type RoleRequestInput = {
  title: string
  city: string
  openings: number
  expMin: number | null
  expMax: number | null
  salaryMin: number | null // ₹ per month
  salaryMax: number | null
  skills: string[]
  about: string | null
  urgent: boolean
}

const clean = (v: unknown, max: number) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max)
const num = (v: unknown) => { const n = Number(String(v ?? "").replace(/[, ]/g, "")); return Number.isFinite(n) && String(v ?? "").trim() !== "" ? n : null }

export function parseRoleRequest(body: any): { ok: true; value: RoleRequestInput } | { ok: false; error: string } {
  const title = clean(body?.title, 120)
  const city = clean(body?.city, 80)
  if (title.length < 3) return { ok: false, error: "Add the role title." }
  if (city.length < 2) return { ok: false, error: "Add the city or location." }
  const openings = Math.round(num(body?.openings) ?? 1)
  if (openings < 1 || openings > 500) return { ok: false, error: "Openings should be between 1 and 500." }
  const expMin = num(body?.expMin), expMax = num(body?.expMax)
  if ((expMin != null && (expMin < 0 || expMin > 40)) || (expMax != null && (expMax < 0 || expMax > 50))) return { ok: false, error: "Experience looks off. Use years, e.g. 2 to 5." }
  if (expMin != null && expMax != null && expMax < expMin) return { ok: false, error: "Maximum experience should be more than the minimum." }
  const salaryMin = num(body?.salaryMin), salaryMax = num(body?.salaryMax)
  if ((salaryMin != null && (salaryMin < 1000 || salaryMin > 2_000_000)) || (salaryMax != null && (salaryMax < 1000 || salaryMax > 2_000_000))) return { ok: false, error: "Enter monthly salary in rupees, e.g. 25000." }
  if (salaryMin != null && salaryMax != null && salaryMax < salaryMin) return { ok: false, error: "Maximum salary should be more than the minimum." }
  const skills = (Array.isArray(body?.skills) ? body.skills : String(body?.skills || "").split(","))
    .map((s: unknown) => clean(s, 40)).filter((s: string) => s.length > 1).slice(0, 12)
  const about = clean(body?.about, 2000) || null
  return { ok: true, value: { title, city, openings, expMin, expMax, salaryMin, salaryMax, skills, about, urgent: !!body?.urgent } }
}

/** The draft job row for admin. */
export function draftJob(v: RoleRequestInput, client: { id: string; name: string }) {
  return {
    title: v.title,
    location: v.city,
    city: v.city,
    client_id: client.id,
    client_name: client.name,
    status: "inactive",
    source: "client_portal",
    openings: v.openings,
    experience_min_years: v.expMin,
    experience_max_years: v.expMax,
    salary_min: v.salaryMin,
    salary_max: v.salaryMax,
    salary_type: v.salaryMin != null || v.salaryMax != null ? "monthly" : null,
    skills_must_have: v.skills.length ? v.skills : null,
    description: v.about,
    urgency_tag: v.urgent ? "urgently_hiring" : null,
    employment_type: "full_time",
  }
}
