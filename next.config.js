/** @type {import('next').NextConfig} */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  process.env.NODE_ENV === "production" && {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      // Next.js hydration uses inline scripts; no third-party scripts are loaded.
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://*.supabase.co",
      "media-src 'self' https://*.supabase.co",
      "font-src 'self'",
      "connect-src 'self'",
      // pdf.js renders résumés in a same-origin worker.
      "worker-src 'self' blob:",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; "),
  },
]
module.exports = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Types are checked by `tsc` and `next build`; lint is not set up for this
  // standalone app yet, and the parent folder's config isn't ours.
  eslint: { ignoreDuringBuilds: true },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders.filter(Boolean) }]
  },
}
