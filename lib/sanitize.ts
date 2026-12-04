/**
 * Allow-list sanitiser for résumé HTML produced by mammoth. Keeps text
 * structure only: no attributes except a safe href, no scripts, styles,
 * images or event handlers.
 */
const ALLOWED = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6", "ul", "ol", "li", "strong", "b", "em", "i", "u", "br", "table", "thead", "tbody", "tr", "td", "th", "a", "sup", "sub", "blockquote"])

export function sanitizeResumeHtml(html: string): string {
  return html
    .replace(/<(script|style|iframe|object|embed|svg|math)[\s\S]*?<\/\1>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\/?([a-z0-9]+)([^>]*)>/gi, (tag, name: string, attrs: string) => {
      const n = name.toLowerCase()
      if (!ALLOWED.has(n)) return ""
      if (tag.startsWith("</")) return `</${n}>`
      if (n === "a") {
        const href = attrs.match(/href\s*=\s*"([^"]*)"/i)?.[1] || ""
        return /^(https?:|mailto:)/i.test(href) ? `<a href="${href.replace(/"/g, "&quot;")}" target="_blank" rel="noopener noreferrer">` : "<a>"
      }
      return `<${n}>`
    })
}
