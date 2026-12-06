import { Database } from "bun:sqlite";
import { readFileSync } from "node:fs";

import type { D1Database } from "@cloudflare/workers-types";

/** A tiny stand-in for D1 on top of bun:sqlite, with the real blog migration applied, so the SQL the blog runs is exercised for real. */
export function fakeD1() {
  const sqlite = new Database(":memory:");
  sqlite.exec(readFileSync(new URL("../../migrations/0002_blog.sql", import.meta.url), "utf8"));
  const db = {
    prepare(sql: string) {
      let params: never[] = [];
      const stmt = {
        bind(...p: unknown[]) {
          params = p as never[];
          return stmt;
        },
        async first() {
          return sqlite.query(sql).get(...params) ?? null;
        },
        async all() {
          return { results: sqlite.query(sql).all(...params), success: true, meta: {} };
        },
        async run() {
          const r = sqlite.query(sql).run(...params);
          return { success: true, meta: { changes: r.changes, last_row_id: Number(r.lastInsertRowid) } };
        },
      };
      return stmt;
    },
  };
  return { db: db as unknown as D1Database, sqlite };
}
