import { beforeEach, describe, expect, it } from "vitest";
import * as L from "./demo/logic";
import { buildDemoWorld } from "./demo/seed";
import type { World } from "./model";
import { check, createCircle, deleteCircle, markRead, renameCircle, setCircleMember } from "./ops";

let w: World;
let me: string;

beforeEach(() => {
  w = buildDemoWorld();
  me = "acc_ayman";
});

describe("demo side of operations", () => {
  it("creates a circle and returns only its id", () => {
    const id = createCircle.demo(w, me, "  Book club ");
    expect(typeof id).toBe("string");
    expect(w.circles.find((c) => c.id === id)?.name).toBe("Book club");
  });

  it("renames and deletes with the same rules as the demo logic", () => {
    const id = createCircle.demo(w, me, "Book club");
    renameCircle.demo(w, me, id, "Reading group");
    expect(w.circles.find((c) => c.id === id)?.name).toBe("Reading group");
    expect(() => renameCircle.demo(w, me, id, "   ")).toThrow(L.SilaError);
    deleteCircle.demo(w, me, id);
    expect(w.circles.some((c) => c.id === id)).toBe(false);
  });

  it("adds and removes a circle member", () => {
    const id = createCircle.demo(w, me, "Book club");
    const someone = L.myPeople(w, me)[0].person.id;
    setCircleMember.demo(w, me, id, someone, true);
    expect(w.circleMembers).toContainEqual({ circleId: id, personId: someone });
    setCircleMember.demo(w, me, id, someone, false);
    expect(w.circleMembers).not.toContainEqual({ circleId: id, personId: someone });
  });

  it("marks every notification read", () => {
    markRead.demo(w, me, undefined);
    expect(w.notifications.filter((n) => n.accountId === me && !n.readAt)).toEqual([]);
  });
});

describe("check", () => {
  const ok = { error: null };
  it("passes a result without an error", () => {
    expect(check(ok)).toBe(ok);
  });
  it("maps a row-level security refusal to forbidden", () => {
    expect(() => check({ error: { code: "42501", message: "rls" } })).toThrow(new L.SilaError("forbidden"));
  });
  it("maps a failed check constraint to the given code", () => {
    expect(() => check({ error: { code: "23514", message: "check" } }, "invalid_name")).toThrow(new L.SilaError("invalid_name"));
  });
  it("maps anything else to unknown, without echoing the database message", () => {
    expect(() => check({ error: { code: "XX000", message: "some detail" } })).toThrow(new L.SilaError("unknown"));
  });
});
