import { StartClient } from "@tanstack/react-start/client";
import { StrictMode, startTransition } from "react";
import { hydrateRoot } from "react-dom/client";

import { registerTr } from "./site/i18n";

/**
 * The default TanStack Start client entry, with one addition: a Turkish page (the server writes data-locale on <html>)
 * loads the Turkish text before it hydrates. That text is a separate file, so the English site never downloads it.
 */
async function boot() {
  if (document.documentElement.dataset.locale === "tr") {
    registerTr((await import("./site/i18n-tr")).TR);
  }
  startTransition(() => {
    hydrateRoot(
      document,
      <StrictMode>
        <StartClient />
      </StrictMode>,
    );
  });
}

void boot();
