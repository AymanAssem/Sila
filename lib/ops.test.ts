import { beforeEach, describe, expect, it } from "vitest";
import * as L from "./demo/logic";
import { buildDemoWorld } from "./demo/seed";
import type { World } from "./model";
import { addRelative, check, createCircle, createFavor, createInvite, deleteCircle, markRead, renameCircle, setCircleMember } from "./ops";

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

  it("adds a relative and returns the new person's id", () => {
    const mine = L.personOfAccount(w, me)!.id;
    const id = addRelative.demo(w, me, { anchorPersonId: mine, relation: "son", displayName: "Omar", isMinor: true });
    expect(L.getPerson(w, id)?.displayName).toBe("Omar");
  });

  it("sends a favor once per request id and returns its id", () => {
    const circleIds = w.circles.filter((c) => c.owner === me).map((c) => c.id);
    const input = { category: "travel" as const, body: "Anyone driving to Alexandria on Friday?", maxDegree: 1 as const, circleIds, expiresIn: "24h" as const, requestId: "req-1" };
    const first = createFavor.demo(w, me, input);
    expect(createFavor.demo(w, me, input)).toBe(first);
    expect(w.favors.filter((f) => f.id === first)).toHaveLength(1);
  });

  it("returns an invite code and reuses the open one", () => {
    const mine = L.personOfAccount(w, me)!.id;
    const placeholder = addRelative.demo(w, me, { anchorPersonId: mine, relation: "brother", displayName: "Karim" });
    const code = createInvite.demo(w, me, placeholder, undefined);
    expect(createInvite.demo(w, me, placeholder, undefined)).toBe(code);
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
