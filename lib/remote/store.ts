"use client";
/**
 * Browser store for the real backend: the same subscribe/getWorld interface as
 * lib/demo/store.ts, filled from Supabase. Row-level security decides which rows
 * come back, so the World only ever holds what this user may see. After every
 * change the store reloads, so screens read the database's answer, never a guess.
 */
import type { World } from "../model";
import { supabase } from "../supabase";
import { TABLES, emptyRows, worldFromRows, type Rows } from "./rows";

let world: World | null = null;
let loading: Promise<void> | null = null;
let started = false;
let error: string | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

/** Supabase returns at most 1000 rows per request by default; a single person's view stays well below that. */
async function fetchRows(accountId: string | null): Promise<Rows> {
  const rows = emptyRows();
  if (!accountId) return rows;
  const client = supabase();
  const results = await Promise.all(TABLES.map((t) => client.from(t).select("*")));
  results.forEach((res, i) => {
    if (res.error) throw new Error(res.error.message);
    (rows as Record<string, unknown[]>)[TABLES[i]] = res.data ?? [];
  });
  return rows;
}

/** Reloads everything this user can read. Concurrent calls share one load. */
export function refresh(): Promise<void> {
  if (loading) return loading;
  loading = (async () => {
    try {
      const { data } = await supabase().auth.getSession();
      const accountId = data.session?.user.id ?? null;
      world = worldFromRows(await fetchRows(accountId), accountId);
      error = null;
    } catch (e) {
      error = e instanceof Error ? e.message : "unknown";
      if (!world) world = worldFromRows(emptyRows(), null);
    } finally {
      loading = null;
      emit();
    }
  })();
  return loading;
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  supabase().auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") void refresh();
  });
  void refresh();
}

/** Null until the first load finishes, like the demo store before hydration. */
export function getWorld(): World | null {
  start();
  return world;
}

export function getServerWorld(): World | null {
  return null;
}

export function getLoadError(): string | null {
  return error;
}

export function subscribe(fn: () => void) {
  listeners.add(fn);
  start();
  return () => listeners.delete(fn);
}
