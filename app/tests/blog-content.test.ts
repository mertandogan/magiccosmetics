import { describe, expect, test } from "bun:test";

import { addHeadingIds, excerptFrom, htmlToText, readingMinutes, safeUrl, sanitizeHtml, slugify, toHtml, truncate } from "../src/lib/blog-content.server";
import { ldScript } from "../src/site/json-ld";

const SAFE_TAGS = new Set("p br hr h2 h3 h4 ul ol li blockquote strong em a img figure figcaption table thead tbody tfoot tr th td caption code pre sup sub dl dt dd".split(" "));
const SAFE_ATTRS = new Set(["a:href", "a:title", "a:rel", "img:src", "img:alt", "img:title", "img:width", "img:height", "img:loading", "img:decoding", "th:colspan", "th:rowspan", "th:scope", "td:colspan", "td:rowspan", "ol:start"]);

/** Reads the sanitiser's output back with an HTML tokenizer: every tag and every attribute that is really in it. */
async function structure(html: string) {
  const tags: string[] = [];
  const attrs: string[] = [];
  await new HTMLRewriter()
    .on("*", {
      element(el: { tagName: string; attributes: Iterable<[string, string]> }) {
        tags.push(el.tagName);
        for (const [name] of el.attributes) attrs.push(`${el.tagName}:${name}`);
      },
    })
    .transform(new Response(html))
    .text();
  return { tags, attrs };
}

const TAB = String.fromCharCode(9);
const LF = String.fromCharCode(10);
const ZERO_WIDTH = String.fromCharCode(0x200b);

describe("sanitizeHtml keeps what an article needs", () => {
  test("headings, paragraphs, lists, emphasis, links and tables survive", async () => {
    const out = await sanitizeHtml(
      '<h2>Wash day</h2><p>Use <strong>less</strong> and <em>scrunch</em>.</p><ul><li>One</li><li>Two</li></ul><ol><li>First</li></ol><a href="https://example.com/guide">a guide</a><table><tr><th>Type</th><td>2A</td></tr></table><blockquote>Quote</blockquote>',
    );
    for (const piece of ["<h2>Wash day</h2>", "<strong>less</strong>", "<em>scrunch</em>", "<li>One</li>", "<ol>", '<a href="https://example.com/guide"', "<table>", "<th>Type</th>", "<blockquote>Quote</blockquote>"]) {
      expect(out).toContain(piece);
    }
  });

  test("the article never brings its own h1, the page title is the only one", async () => {
    const out = await sanitizeHtml("<h1>Big</h1><h5>Small</h5><b>bold</b><i>it</i>");
    expect(out).not.toContain("<h1");
    expect(out).toContain("<h2>Big</h2>");
    expect(out).toContain("<h4>Small</h4>");
    expect(out).toContain("<strong>bold</strong>");
    expect(out).toContain("<em>it</em>");
  });

  test("unknown wrappers are unwrapped and their text is kept", async () => {
    const out = await sanitizeHtml('<section class="x"><custom-tag>kept text</custom-tag> <span style="color:red">plain</span></section>');
    expect(out).toContain("kept text");
    expect(out).toContain("plain");
    expect(out).not.toMatch(/<(section|custom-tag|span)/);
    expect(out).not.toContain("style");
  });
});

describe("sanitizeHtml removes everything that can run or phone home", () => {
  const dropped = [
    "<script>alert(1)</script><p>after</p>",
    "<style>body{display:none}</style><p>after</p>",
    '<iframe src="https://evil.example"></iframe><p>after</p>',
    "<svg><script>alert(1)</script></svg><p>after</p>",
    "<math><mi>x</mi></math><p>after</p>",
    '<form action="https://evil.example"><input name="x"></form><p>after</p>',
    "<object data=x></object><embed src=x><p>after</p>",
    "<noscript><p>hidden</p></noscript><p>after</p>",
    "<template><p>hidden</p></template><p>after</p>",
    "<!-- <script>alert(1)</script> --><p>after</p>",
    "<!DOCTYPE html><p>after</p>",
  ];
  for (const html of dropped) {
    test(html.slice(0, 48), async () => {
      const out = await sanitizeHtml(html);
      expect(out).toContain("<p>after</p>");
      expect(out).not.toMatch(/<\s*\/?\s*(script|style|iframe|svg|math|form|input|object|embed|noscript|template)/i);
      expect(out).not.toContain("alert(1)");
      expect(out).not.toContain("hidden");
      expect(out).not.toContain("<!--");
    });
  }

  test("event handlers, style, id and class attributes are stripped", async () => {
    const out = await sanitizeHtml('<p onclick="alert(1)" style="x:y" id="a" class="b" data-x="1" onmouseover=alert(2)>text</p><img src="https://cdn.example.com/a.jpg" alt="Curls" onerror="alert(3)" srcset="x 1x">');
    expect(out).toContain("<p>text</p>");
    expect(out).not.toMatch(/on[a-z]+=/i);
    expect(out).not.toContain("style=");
    expect(out).not.toContain("id=");
    expect(out).not.toContain("class=");
    expect(out).not.toContain("srcset");
  });

  const hostile = [
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "  javascript:alert(1)",
    `java${TAB}script:alert(1)`,
    `java${LF}script:alert(1)`,
    `java${ZERO_WIDTH}script:alert(1)`,
    "&#106;avascript:alert(1)",
    "&#x6A;avascript:alert(1)",
    "java&Tab;script:alert(1)",
    "vbscript:msgbox(1)",
    "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==",
    "//evil.example/phish",
    "/\\evil.example",
    "file:///etc/passwd",
    "ftp://evil.example/x",
    "evil.example/relative",
  ];
  for (const href of hostile) {
    test(`link target is dropped: ${href.slice(0, 30)}`, async () => {
      const out = await sanitizeHtml(`<p><a href="${href}">click</a></p>`);
      expect(out).toContain("click");
      expect(out).not.toMatch(/href=/i);
      expect(out.toLowerCase()).not.toContain("javascript");
    });
  }

  test("only https images are kept, and they are lazy loaded with alt text", async () => {
    const out = await sanitizeHtml('<img src="https://cdn.example.com/a.jpg" alt="Curls"><img src="http://cdn.example.com/b.jpg"><img src="data:image/png;base64,AAAA"><img src="/assets/x.webp"><img>');
    expect(out).toContain('src="https://cdn.example.com/a.jpg"');
    expect(out).toContain('alt="Curls"');
    expect(out).toContain('loading="lazy"');
    expect(out).not.toContain("http://");
    expect(out).not.toContain("data:");
    expect(out).toContain('src="/assets/x.webp"');
    // the https image and the site-relative one stay; http, data: and src-less images go
    expect(out.match(/<img/g)?.length ?? 0).toBe(2);
  });

  test("safe link kinds still work", async () => {
    const out = await sanitizeHtml('<a href="/collections/curl-care">a</a><a href="#faq">b</a><a href="mailto:info@magiccosmetics.co.uk">c</a><a href="http://example.com/x">d</a>');
    expect(out).toContain('href="/collections/curl-care"');
    expect(out).toContain('href="#faq"');
    expect(out).toContain('href="mailto:info@magiccosmetics.co.uk"');
    expect(out).toContain('href="http://example.com/x"');
  });

  test("outside links get rel noopener noreferrer, our own links do not", async () => {
    const out = await sanitizeHtml('<a href="https://example.com/x">out</a><a href="https://magiccosmetics.co.uk/blog">in</a><a href="https://shop.magiccosmetics.co.uk/">shop</a>');
    expect(out).toMatch(/<a href="https:\/\/example.com\/x"[^>]*rel="noopener noreferrer"/);
    expect(out).not.toMatch(/magiccosmetics\.co\.uk[^>]*rel=/);
  });

  test("a quote smuggled into an attribute cannot break out of it", async () => {
    const out = await sanitizeHtml('<img src="https://cdn.example.com/a.jpg" alt=\'x" onerror="alert(1)\'><a href="https://example.com/?q=1&quot; onmouseover=&quot;alert(1)" title=\'t" onclick="alert(1)\'>go</a>');
    const { tags, attrs } = await structure(out);
    expect(tags.filter((t) => !SAFE_TAGS.has(t))).toEqual([]);
    expect(attrs.filter((a) => !SAFE_ATTRS.has(a))).toEqual([]);
  });

  test("whatever the input, the result has no script-capable markup", async () => {
    const nasty = [
      "<p><scr<script>ipt>alert(1)</scr</script>ipt></p>",
      '<a href="x" onfocus=alert(1) autofocus>x</a>',
      '<p title="</p><script>alert(1)</script>">x</p>',
      "<div><p>a</div></p><script>alert(1)</script>",
      '<img src=x onerror=alert(1)//',
      '<a href="javascript&colon;alert(1)">x</a>',
      "<table><tr><td><script>alert(1)</script></td></tr></table>",
    ];
    for (const html of nasty) {
      const out = await sanitizeHtml(html);
      const { tags, attrs } = await structure(out);
      expect(tags.filter((t) => !SAFE_TAGS.has(t))).toEqual([]);
      expect(attrs.filter((a) => !SAFE_ATTRS.has(a))).toEqual([]);
      expect(out).not.toMatch(/<[a-z][^>]*(?:href|src)\s*=\s*["']?\s*javascript:/i);
    }
  });
});

describe("safeUrl", () => {
  test("accepts https, and http for links only", () => {
    expect(safeUrl("https://example.com/a b", "image")).toBe("https://example.com/a%20b");
    expect(safeUrl("http://example.com/a", "link")).toBe("http://example.com/a");
    expect(safeUrl("http://example.com/a", "image")).toBeNull();
  });
  test("a tab or newline hidden inside the scheme is read the way a browser reads it", () => {
    expect(safeUrl("ht" + TAB + "tps://example.com/x", "link")).toBe("https://example.com/x");
    expect(safeUrl("java" + TAB + "script:alert(1)", "link")).toBeNull();
  });
  test("web addresses that carry a login are refused", () => {
    expect(safeUrl("https://magiccosmetics.co.uk@evil.example/", "link")).toBeNull();
  });
  test("rejects anything else", () => {
    for (const v of ["", "   ", "javascript:alert(1)", "data:text/plain,hi", "//x.y", "relative/path", "https://" + "a".repeat(2100)]) expect(safeUrl(v, "link")).toBeNull();
    expect(safeUrl("mailto:a@b.co", "image")).toBeNull();
  });
});

describe("content helpers", () => {
  test("Markdown is converted, HTML is left alone", () => {
    expect(toHtml("# Title\n\nSome **bold** text.")).toContain("<strong>bold</strong>");
    expect(toHtml("# Title\n\nSome **bold** text.")).toContain("<h1");
    expect(toHtml("<p>Already <em>html</em></p>")).toBe("<p>Already <em>html</em></p>");
    expect(toHtml("<p>html</p>", "markdown")).toContain("<p>html</p>");
  });

  test("htmlToText, excerpt and reading time", () => {
    expect(htmlToText("<p>One &amp; two</p><p>three&nbsp;four</p>")).toBe("One & two three four");
    expect(excerptFrom("<h2>Head</h2><p>First paragraph here.</p><p>Second.</p>")).toBe("First paragraph here.");
    expect(truncate("word ".repeat(100), 40).length).toBeLessThanOrEqual(40);
    expect(readingMinutes("<p>" + "word ".repeat(660) + "</p>")).toBe(3);
    expect(readingMinutes("<p>short</p>")).toBe(1);
  });

  test("slugify", () => {
    expect(slugify("Curl Cream & Waves: 5 Tips!")).toBe("curl-cream-and-waves-5-tips");
    expect(slugify("Crème Brûlée")).toBe("creme-brulee");
    expect(slugify("!!!")).toBe("");
    expect(slugify("a".repeat(200)).length).toBeLessThanOrEqual(80);
  });

  test("headings get unique anchors and the outline follows", () => {
    const { html, toc } = addHeadingIds("<h2>Step one</h2><p>x</p><h3>Detail</h3><h2>Step one</h2><h2>FAQ</h2>");
    expect(toc.map((t) => t.id)).toEqual(["step-one", "detail", "step-one-2", "faq-2"]);
    expect(toc.map((t) => t.level)).toEqual([2, 3, 2, 2]);
    expect(html).toContain('<h2 id="step-one">Step one</h2>');
  });
});

describe("JSON-LD", () => {
  test("a hostile value cannot close the script element", () => {
    const text = ldScript([{ "@type": "Article", headline: "</script><script>alert(1)</script>" }]);
    expect(text).not.toContain("<");
    expect(JSON.parse(text)["@graph"][0].headline).toBe("</script><script>alert(1)</script>");
  });
});
