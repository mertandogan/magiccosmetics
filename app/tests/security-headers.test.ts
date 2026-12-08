import { expect, test } from "bun:test";
import { applySecurityHeaders } from "../src/lib/security-headers.server";

test("allows the host approval iframe and preserves the response", async () => {
  const response = applySecurityHeaders(new Response("ok", { status: 201 }));
  expect(response.status).toBe(201);
  expect(await response.text()).toBe("ok");
  expect(response.headers.get("content-security-policy")).toContain(
    "frame-src 'self' https://auth.higgsfield.app https://auth.higgsfield-dev.app;",
  );
  expect(response.headers.get("content-security-policy")).not.toContain("frame-ancestors");
});

test("forbids framing on the production domains, and only there", () => {
  for (const host of ["magiccosmetics.co.uk", "www.magiccosmetics.co.uk", "magiccosmetics.com.tr"]) {
    const response = applySecurityHeaders(new Response("ok"), new Request(`https://${host}/`));
    expect(response.headers.get("content-security-policy")).toContain("; frame-ancestors 'none'");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(response.headers.get("x-robots-tag")).toBeNull();
  }
  for (const host of ["magiccosmetics.acme.workers.dev", "localhost:8787"]) {
    const response = applySecurityHeaders(new Response("ok"), new Request(`https://${host}/`));
    expect(response.headers.get("content-security-policy")).not.toContain("frame-ancestors");
    expect(response.headers.get("x-frame-options")).toBeNull();
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  }
});

test("HSTS pins the exact host only: no includeSubDomains, no preload", () => {
  for (const host of ["magiccosmetics.com.tr", "magiccosmetics.co.uk", "magiccosmetics.acme.workers.dev"]) {
    const response = applySecurityHeaders(new Response("ok"), new Request(`https://${host}/`));
    const hsts = response.headers.get("strict-transport-security") ?? "";
    expect(hsts).toMatch(/^max-age=\d+$/);
    expect(hsts).not.toContain("includeSubDomains");
    expect(hsts).not.toContain("preload");
  }
});
