import { Fragment, createContext, useContext, useMemo, type ReactNode } from "react";

/** The two languages of the site: English for the UK and the rest of the world, Turkish for Turkey. */
export type Locale = "en" | "tr";

/** Hosts that serve the Turkish site by default. Any other host serves English unless the visitor chose a language. */
export const TR_HOSTS = ["magiccosmetics.com.tr", "www.magiccosmetics.com.tr"];
/** Cookie that remembers a chosen language. It is only ever set by ?lang=tr or ?lang=en, or by the country redirect. */
export const LOCALE_COOKIE = "mc_lang";

export const asLocale = (value: unknown): Locale | null => (value === "tr" || value === "en" ? value : null);
export const isTrHost = (host: string) => TR_HOSTS.includes(host.toLowerCase().split(":")[0]);

/**
 * The Turkish text. It is a separate file (i18n-tr.ts) so that the English site never downloads it: the Worker registers it
 * once at start (src/server.ts), and the browser registers it before hydrating, only on a Turkish page (src/client.tsx).
 */
let TR: Record<string, string> = {};
export function registerTr(dictionary: Record<string, string>) {
  TR = dictionary;
}

/**
 * English source text in, text for the locale out. English is the key, so a string without a Turkish version still
 * shows (in English) instead of nothing, and a test lists every missing one. {name} placeholders are filled from vars.
 */
export function translate(locale: Locale, text: string, vars?: Record<string, string | number>): string {
  const base = locale === "tr" ? (TR[text] ?? text) : text;
  return vars ? base.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match)) : base;
}

export type T = (text: string, vars?: Record<string, string | number>) => string;
export const makeT = (locale: Locale): T => (text, vars) => translate(locale, text, vars);

const LocaleContext = createContext<Locale>("en");
export const LocaleProvider = LocaleContext.Provider;
export const useLocale = () => useContext(LocaleContext);
export function useT(): T {
  const locale = useLocale();
  return useMemo(() => makeT(locale), [locale]);
}

/** BCP 47 tag for <html lang> and og:locale. */
export const htmlLang = (locale: Locale) => (locale === "tr" ? "tr-TR" : "en-GB");
export const ogLocale = (locale: Locale) => (locale === "tr" ? "tr_TR" : "en_GB");

/** Like t(), for a sentence that holds elements (a link, say): each {name} placeholder is replaced by the node of the same name. */
export function tRich(t: T, text: string, parts: Record<string, ReactNode>): ReactNode[] {
  return t(text)
    .split(/(\{\w+\})/)
    .map((chunk, i) => {
      const name = /^\{(\w+)\}$/.exec(chunk)?.[1];
      if (name && name in parts) return <Fragment key={i}>{parts[name]}</Fragment>;
      return chunk;
    })
    .filter((chunk) => chunk !== "");
}
