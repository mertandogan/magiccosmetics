import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";

import type { Locale } from "./i18n";

/**
 * The language of the page being rendered, readable anywhere (a route's head(), the root component, a server render).
 * Server: src/server.ts decides it from the address, the saved choice and the host, and passes it in the x-mc-locale
 * header, which it always overwrites, so a visitor cannot send their own. Browser: the server wrote it on <html data-locale>
 * (not on lang, which a page translator may change), and it cannot change while the page stays open.
 */
export const currentLocale = createIsomorphicFn()
  .server((): Locale => (getRequestHeader("x-mc-locale") === "tr" ? "tr" : "en"))
  .client((): Locale => (document.documentElement.dataset.locale === "tr" ? "tr" : "en"));
