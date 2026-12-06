import { marked } from "marked";

/**
 * Content helpers for the blog: turn whatever the publishing tool sends (HTML or Markdown) into a small, safe subset of HTML.
 * The sanitiser uses HTMLRewriter (a real HTML tokenizer, built into Cloudflare Workers and Bun), never regular expressions on markup.
 */

/** The slice of the HTMLRewriter element API used here. */
interface RwElement {
  tagName: string;
  readonly attributes: Iterable<[string, string]>;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): unknown;
  removeAttribute(name: string): unknown;
  remove(): unknown;
  removeAndKeepContent(): unknown;
}
interface RwNode {
  remove(): unknown;
}
interface Rewriter {
  on(selector: string, handlers: { element?: (el: RwElement) => void; comments?: (c: RwNode) => void }): Rewriter;
  onDocument(handlers: { comments?: (c: RwNode) => void; doctype?: (d: RwNode) => void }): Rewriter;
  transform(response: Response): Response;
}
const newRewriter = (): Rewriter => new (globalThis as unknown as { HTMLRewriter: new () => Rewriter }).HTMLRewriter();

/** Tags that survive as they are. */
const KEEP = new Set([
  "p", "br", "hr", "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "strong", "em", "a", "img", "figure", "figcaption",
  "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption", "code", "pre", "sup", "sub", "dl", "dt", "dd",
]);
/** The post title is the page's only h1, so content headings are shifted down. */
const RENAME: Record<string, string> = { h1: "h2", h5: "h4", h6: "h4", b: "strong", i: "em" };
/** Tags removed together with everything inside them. Any other unknown tag is unwrapped and its text kept. */
const DROP = new Set([
  "script", "style", "iframe", "frame", "frameset", "object", "embed", "applet", "form", "input", "button", "select", "textarea",
  "option", "optgroup", "datalist", "svg", "math", "canvas", "audio", "video", "source", "track", "link", "meta", "base", "title",
  "head", "noscript", "template", "dialog", "map", "area", "portal", "slot", "marquee", "xmp", "plaintext", "noembed", "noframes",
]);
const ALLOWED_ATTRS: Record<string, readonly string[]> = {
  a: ["href", "title"],
  img: ["src", "alt", "width", "height", "title"],
  th: ["colspan", "rowspan", "scope"],
  td: ["colspan", "rowspan"],
  ol: ["start"],
};
const NUMERIC_ATTRS = new Set(["width", "height", "colspan", "rowspan", "start"]);

/** Accepts https/http links, mailto links (links only), site-relative paths and in-page anchors. Images must be https or site-relative. */
export function safeUrl(value: string, kind: "link" | "image"): string | null {
  const raw = value.trim();
  if (!raw || raw.length > 2000) return null;
  // Browsers ignore whitespace, control and zero-width characters inside a scheme, so compare without them.
  const compact = raw.replace(/[\u0000-\u0020\u007f-\u009f\u00a0\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]+/g, "");
  if (/^https?:\/\//i.test(compact)) {
    try {
      // Judge the parsed address, not the text: a browser reads the same URL the same way, and spaces become %20 instead of vanishing.
      const u = new URL(raw);
      if (u.protocol !== "https:" && !(kind === "link" && u.protocol === "http:")) return null;
      if (u.username || u.password) return null;
      return u.href;
    } catch {
      return null;
    }
  }
  if (kind === "link" && /^mailto:[^\s<>"']+@[^\s<>"']+$/i.test(compact)) return compact;
  if (compact.startsWith("/") && !compact.startsWith("//") && !compact.startsWith("/\\")) return compact;
  if (kind === "link" && compact.length > 1 && compact.startsWith("#")) return compact;
  return null;
}

const isExternal = (href: string) => /^https?:\/\//i.test(href) && !/^https?:\/\/(?:[a-z0-9-]+\.)*magiccosmetics\.co\.uk(?:[/?#]|$)/i.test(href);

function cleanElement(el: RwElement) {
  const tag = el.tagName.toLowerCase();
  if (DROP.has(tag)) {
    el.remove();
    return;
  }
  const renamed = RENAME[tag];
  if (!renamed && !KEEP.has(tag)) {
    el.removeAndKeepContent();
    return;
  }
  const name = renamed ?? tag;
  if (renamed) el.tagName = renamed;
  const allowed = ALLOWED_ATTRS[name] ?? [];
  for (const [attr, value] of Array.from(el.attributes)) {
    const a = attr.toLowerCase();
    if (!allowed.includes(a)) {
      el.removeAttribute(attr);
    } else if (a === "href") {
      const u = safeUrl(value, "link");
      if (u) el.setAttribute("href", u);
      else el.removeAttribute(attr);
    } else if (a === "src") {
      const u = safeUrl(value, "image");
      if (u) el.setAttribute("src", u);
      else el.removeAttribute(attr);
    } else if (NUMERIC_ATTRS.has(a)) {
      if (!/^\d{1,4}$/.test(value.trim())) el.removeAttribute(attr);
    } else if (a === "scope") {
      if (!["row", "col", "rowgroup", "colgroup"].includes(value.trim())) el.removeAttribute(attr);
    } else if (a === "alt" || a === "title") {
      el.setAttribute(a, value.slice(0, 300));
    }
  }
  if (name === "a") {
    const href = el.getAttribute("href");
    if (href && isExternal(href)) el.setAttribute("rel", "noopener noreferrer");
  }
  if (name === "img") {
    if (!el.getAttribute("src")) {
      el.remove();
      return;
    }
    if (el.getAttribute("alt") === null) el.setAttribute("alt", "");
    el.setAttribute("loading", "lazy");
    el.setAttribute("decoding", "async");
  }
}

/** Last line of defence: nothing that can run script may survive. If it does, the post is reduced to plain paragraphs. */
const UNSAFE_OUTPUT = /<\s*\/?\s*(?:script|style|iframe|object|embed|svg|math|form|link|meta|base)\b|<[^>]*\s(?:on[a-z]+|srcdoc|style|formaction)\s*=|=\s*["']?\s*(?:javascript|vbscript|data)\s*:/i;

export async function sanitizeHtml(html: string): Promise<string> {
  const out = await newRewriter()
    .onDocument({ comments: (c) => c.remove(), doctype: (d) => d.remove() })
    .on("*", { element: cleanElement, comments: (c) => c.remove() })
    .transform(new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } }))
    .text();
  if (UNSAFE_OUTPUT.test(out)) {
    console.error("blog sanitiser: unsafe markup survived, falling back to plain text");
    return plainTextToHtml(htmlToText(out));
  }
  return out.trim();
}

export function markdownToHtml(md: string): string {
  return marked.parse(md, { async: false, gfm: true, breaks: false }) as string;
}

/** HTML stays HTML, anything else is read as Markdown (plain text is valid Markdown). */
export function toHtml(content: string, format: "html" | "markdown" | "auto" = "auto"): string {
  const looksHtml = /<\/?(?:p|h[1-6]|ul|ol|li|div|section|table|blockquote|br|strong|em|a|img|figure)\b[^>]*>/i.test(content);
  const fmt = format === "auto" ? (looksHtml ? "html" : "markdown") : format;
  return fmt === "markdown" ? markdownToHtml(content) : content;
}

export const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

export function plainTextToHtml(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtml(p)}</p>`)
    .join("\n");
}

const NAMED: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", hellip: "…", pound: "£" };
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, body: string) => {
    if (body[0] === "#") {
      const code = body[1].toLowerCase() === "x" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : m;
    }
    return NAMED[body.toLowerCase()] ?? m;
  });
}

/** Visible text of already-sanitised HTML, block boundaries become spaces. */
export function htmlToText(html: string): string {
  const spaced = html.replace(/<\/(?:p|li|h[1-6]|div|tr|blockquote|figcaption|dd|dt|td|th|caption)>|<br\s*\/?>/gi, " ");
  return decodeEntities(spaced.replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
}

export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const at = cut.lastIndexOf(" ");
  return `${(at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[\s,;:.\-–—]+$/, "")}…`;
}

/** First paragraph as a summary, used when the tool sends no excerpt. */
export function excerptFrom(html: string, max = 170): string {
  const first = /<p>([\s\S]*?)<\/p>/i.exec(html);
  return truncate(htmlToText(first ? first[1] : html), max);
}

export function readingMinutes(html: string): number {
  const words = htmlToText(html).split(" ").filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
}

export type Toc = { id: string; text: string; level: 2 | 3 };
const RESERVED_IDS = new Set(["main", "top", "content", "faq", "toc", "root"]);

/** Gives every h2 and h3 a stable anchor id and returns the outline. Run on sanitised HTML only. */
export function addHeadingIds(html: string): { html: string; toc: Toc[] } {
  const used = new Set<string>(RESERVED_IDS);
  const toc: Toc[] = [];
  const out = html.replace(/<h([23])>([\s\S]*?)<\/h\1>/gi, (whole, level: string, inner: string) => {
    const text = htmlToText(inner);
    if (!text) return whole;
    const base = slugify(text) || "section";
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    toc.push({ id, text, level: Number(level) as 2 | 3 });
    return `<h${level} id="${id}">${inner}</h${level}>`;
  });
  return { html: out, toc };
}
