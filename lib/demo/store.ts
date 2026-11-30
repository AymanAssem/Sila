"use client";
/**
 * Browser store for demo mode: the World lives in localStorage, actions run the
 * same rules as the Postgres RPCs (lib/demo/logic.ts) on a draft copy and only
 * commit when they succeed.
 */
import type { World } from "../model";
import { runJobs } from "./logic";
import { buildDemoWorld, DEMO_VERSION } from "./seed";
import { storage } from "../platform";

const KEY = "sila.demo.world";
let world: World | null = null;
const listeners = new Set<() => void>();

function load(): World {
  const raw = storage.get(KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as World;
      if (parsed.version === DEMO_VERSION) return parsed;
    } catch {
      /* fall through to a fresh seed */
    }
  }
  return buildDemoWorld();
}

function save() {
  if (world) storage.set(KEY, JSON.stringify(world));
}

function emit() {
  for (const l of listeners) l();
}

export function getWorld(): World | null {
  if (typeof window === "undefined") return null;
  if (!world) {
    world = load();
    if (runJobs(world)) save();
  }
  return world;
}

export function getServerWorld(): World | null {
  return null;
}

export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Runs `fn` on a draft; commits and notifies only if it doesn't throw. */
export function act<T>(fn: (draft: World, me: string | null) => T): T {
  const current = getWorld();
  if (!current) throw new Error("store not ready");
  const draft = structuredClone(current);
  const result = fn(draft, draft.session.accountId);
  world = draft;
  save();
  emit();
  return result;
}

export function tick() {
  const w = getWorld();
  if (!w) return;
  const draft = structuredClone(w);
  if (runJobs(draft)) {
    world = draft;
    save();
    emit();
  }
}

export function resetDemo(keepSession = false) {
  const session = world?.session;
  world = buildDemoWorld();
  if (keepSession && session) world.session = session;
  save();
  emit();
}
