import { beforeEach, describe, expect, it } from "vitest";
import * as L from "./logic";
import { buildDemoWorld } from "./seed";
import type { World } from "../model";

const T0 = Date.parse("2027-02-01T10:00:00Z");
let now = T0;
L.setClock(() => now);

let w: World;
beforeEach(() => {
  now = T0;
  w = buildDemoWorld(T0);
});

const AYMAN = "acc_ayman";
const label = (viewer: string, person: string) => L.labelFor(w, viewer, `p_${person}`)?.label;

describe("How are we related? (15 sample pairs)", () => {
  const cases: Array<[string, string, string]> = [
    ["khaled", "والد / أب", "Father"],
    ["mona", "والدة / أم", "Mother"],
    ["hassan", "جد (أبو الأب)", "Grandfather (father's side)"],
    ["fatma", "جدة (أم الأم)", "Grandmother (mother's side)"],
    ["omar", "عم", "Uncle (father's side)"],
    ["laila", "عمة", "Aunt (father's side)"],
    ["tarek", "خال", "Uncle (mother's side)"],
    ["hoda", "خالة", "Aunt (mother's side)"],
    ["youssef", "ابن عم", "Cousin (father's brother's son)"],
    ["mariam", "بنت خالة", "Cousin (mother's sister's daughter)"],
    ["ziad", "ابن أخ", "Nephew (brother's son)"],
    ["jana", "بنت أخت", "Niece (sister's daughter)"],
    ["rasha", "زوجة العم", "Aunt by marriage (father's brother's wife)"],
    ["salma", "بنت / ابنة", "Daughter"],
    ["sara", "أخت", "Sister"],
  ];
  for (const [who, ar, en] of cases) {
    it(who, () => {
      expect(label(AYMAN, who)).toMatchObject({ ar, en });
    });
  }
  it("a friend of a cousin is described through the path", () => {
    // Youssef's view: Hany is his friend; from Ayman's view Hany is 5 hops away.
    expect(label("acc_youssef", "hany")).toMatchObject({ en: "Friend" });
    const l = label(AYMAN, "hany");
    expect(l?.en).toBe("A friend of your cousin Youssef Assem");
  });
  it("masks people the viewer cannot see", () => {
    // Karim (not yet confirmed) is unreachable; Youssef cannot see Ayman's private placeholders.
    expect(L.relationPath(w, AYMAN, "p_karim")).toBeNull();
    const path = L.relationPath(w, "acc_youssef", "p_ayman")!;
    expect(path.map((n) => n.name)).toEqual([null, null, "Ayman Assem"]);
    expect(L.labelFor(w, "acc_youssef", "p_ayman")!.label.en).toBe("Cousin (father's brother's son)");
  });
});

describe("privacy rules", () => {
  it("pending links are invisible to third parties", () => {
    const people = L.myPeople(w, "acc_sara").map((r) => r.person.id);
    expect(people).not.toContain("p_omark");
    expect(L.canSeePerson(w, "acc_sara", "p_karim")).toBe(false);
  });
  it("the people involved see a pending link", () => {
    expect(L.canSeePerson(w, AYMAN, "p_omark")).toBe(true);
    expect(L.incomingRequests(w, AYMAN).map((r) => r.proposedBy).sort()).toEqual(["acc_karim", "acc_omark"]);
  });
  it("someone else's placeholders are private", () => {
    expect(L.canSeePerson(w, "acc_sara", "p_hassan")).toBe(false);
    expect(L.canSeePerson(w, AYMAN, "p_hassan")).toBe(true);
  });
  it("only_me privacy hides an account from everyone else", () => {
    w.accounts.find((a) => a.id === "acc_lina")!.privacy = "only_me";
    // still visible through the direct link? No: reach is 0, but direct links are explicit consent.
    expect(L.canSeePerson(w, "acc_dina", "p_lina")).toBe(false);
  });
  it("blocked users see nothing of each other", () => {
    L.block(w, AYMAN, "acc_lina");
    expect(L.canSeePerson(w, "acc_lina", "p_ayman")).toBe(false);
    expect(L.canSeePerson(w, AYMAN, "p_lina")).toBe(false);
  });
});

describe("relationships", () => {
  it("adds a private relative as confirmed and a real-account link as pending", () => {
    const p = L.addRelative(w, AYMAN, { anchorPersonId: "p_ayman", relation: "son", displayName: "Adam", isMinor: true });
    const rels = w.relationships.filter((r) => r.personB === p.id);
    expect(rels.find((r) => r.personA === "p_ayman")?.status).toBe("confirmed");
    // Nour is a real account → her parent link to Adam waits for her.
    const nourLink = rels.find((r) => r.personA === "p_nour");
    expect(nourLink?.status).toBe("pending");
  });
  it("only the non-proposing side can respond", () => {
    const r = L.incomingRequests(w, AYMAN).find((x) => x.proposedBy === "acc_omark")!;
    expect(() => L.respondRelationship(w, "acc_omark", r.id, "confirm")).toThrow("forbidden");
    L.respondRelationship(w, AYMAN, r.id, "confirm");
    expect(r.status).toBe("confirmed");
  });
  it("a correction goes back to the original proposer", () => {
    const r = L.incomingRequests(w, AYMAN).find((x) => x.proposedBy === "acc_omark")!;
    L.respondRelationship(w, AYMAN, r.id, "correct", "friend");
    expect(r.type).toBe("friend");
    expect(L.incomingRequests(w, "acc_omark").map((x) => x.id)).toContain(r.id);
  });
  it("confirming Karim makes him Ayman's maternal cousin", () => {
    const r = L.incomingRequests(w, AYMAN).find((x) => x.proposedBy === "acc_karim")!;
    L.respondRelationship(w, AYMAN, r.id, "confirm");
    expect(label(AYMAN, "karim")).toMatchObject({ ar: "ابن خال" });
  });
});

describe("invites", () => {
  it("a new user claims a placeholder and must confirm the facts", () => {
    const acc = L.signIn(w, "+201099999999");
    const p = L.claimInvite(w, acc.id, "LA2LAAS3MT");
    expect(p.id).toBe("p_laila");
    expect(p.accountId).toBe(acc.id);
    const pending = L.incomingRequests(w, acc.id);
    expect(pending.length).toBeGreaterThan(0);
    for (const r of pending) L.respondRelationship(w, acc.id, r.id, "confirm");
    expect(L.personStatus(w, AYMAN, p)).toBe("confirmed");
    expect(label(acc.id, "ayman")).toMatchObject({ en: "Nephew (brother's son)" });
    expect(() => L.claimInvite(w, acc.id, "LA2LAAS3MT")).toThrow("invite_used");
  });
  it("merges into an existing person, keeping the earliest duplicate", () => {
    const acc = L.signIn(w, "+201099999998");
    L.completeOnboarding(w, acc.id, { displayName: "Laila A.", gender: "female", language: "en", privacy: "confirmed", adult: true });
    const mine = L.personOfAccount(w, acc.id)!;
    const p = L.claimInvite(w, acc.id, "LA2LAAS3MT");
    expect(p.id).toBe(mine.id);
    expect(L.getPerson(w, "p_laila")).toBeUndefined();
    expect(w.relationships.some((r) => r.personA === "p_laila" || r.personB === "p_laila")).toBe(false);
  });
  it("limits invites to 20 per day", () => {
    for (let i = 0; i < 20; i++) {
      const p = L.addRelative(w, AYMAN, { anchorPersonId: "p_ayman", relation: "friend", gender: "male", displayName: `F${i}` });
      L.createInvite(w, AYMAN, p.id);
    }
    const p = L.addRelative(w, AYMAN, { anchorPersonId: "p_ayman", relation: "friend", gender: "male", displayName: "Last" });
    expect(() => L.createInvite(w, AYMAN, p.id)).toThrow("invite_limit");
  });
});

describe("favors", () => {
  it("full lifecycle; requester never sees 'not me'", () => {
    const f = w.favors.find((x) => x.id === "f_pediatrician")!;
    const answers = L.visibleAnswers(w, AYMAN, f);
    expect(answers.map((a) => a.responder).sort()).toEqual(["acc_sara", "acc_youssef"]);
    L.chooseHelper(w, AYMAN, f.id, "acc_sara");
    expect(() => L.revealContact(w, AYMAN, f.id, "call")).toThrow("forbidden");
    const rv = L.revealContact(w, "acc_sara", f.id, "whatsapp");
    expect(f.status).toBe("helped");
    expect(L.getRevealedContact(w, AYMAN, rv.id)).toEqual({ channel: "whatsapp", value: "+201000000003" });
    // nobody else can read it
    expect(L.getRevealedContact(w, "acc_ahmed", rv.id)).toBeNull();
    // contact disappears after 24h
    now = T0 + 25 * 3600_000;
    L.runJobs(w);
    expect(L.getRevealedContact(w, AYMAN, rv.id)).toBeNull();
  });
  it("max 3 open favors and idempotent request ids", () => {
    const base = { category: "other" as const, maxDegree: 1 as const, circleIds: ["c_ayman_family"], expiresIn: "6h" as const };
    const a = L.createFavor(w, AYMAN, { ...base, body: "first ask", requestId: "x1" });
    expect(L.createFavor(w, AYMAN, { ...base, body: "first ask", requestId: "x1" }).id).toBe(a.id);
    L.createFavor(w, AYMAN, { ...base, body: "second ask", requestId: "x2" });
    expect(() => L.createFavor(w, AYMAN, { ...base, body: "third ask", requestId: "x3" })).toThrow("favor_limit");
  });
  it("2nd-degree audience respects friends-of-friends privacy", () => {
    const one = L.favorAudience(w, AYMAN, ["c_ayman_close"], 1).map((r) => r.accountId);
    expect(one).not.toContain("acc_hany");
    const two = L.favorAudience(w, AYMAN, ["c_ayman_close"], 2);
    expect(two).toContainEqual({ accountId: "acc_hany", degree: 2 });
  });
  it("favors expire", () => {
    now = T0 + 22 * 3600_000;
    L.runJobs(w);
    expect(w.favors.find((x) => x.id === "f_pediatrician")!.status).toBe("expired");
  });
  it("blocked recipients cannot see the favor", () => {
    L.block(w, "acc_youssef", AYMAN);
    const f = w.favors.find((x) => x.id === "f_alex")!;
    expect(L.canSeeFavor(w, AYMAN, f)).toBe(false);
  });
});

describe("onboarding & data rights", () => {
  it("rejects under-18 and creates default circles", () => {
    const acc = L.signIn(w, "+201011111111");
    expect(() => L.completeOnboarding(w, acc.id, { displayName: "X", gender: "male", language: "ar", privacy: "confirmed", adult: false })).toThrow("adult_required");
    L.completeOnboarding(w, acc.id, { displayName: "X", gender: "male", language: "ar", privacy: "confirmed", adult: true });
    expect(w.circles.filter((c) => c.owner === acc.id).map((c) => c.kind).sort()).toEqual(["family", "friends", "work"]);
  });
  it("export excludes other people's private fields", () => {
    const data = L.exportMyData(w, "acc_youssef");
    const json = JSON.stringify(data);
    expect(json).not.toContain("+201000000001"); // Ayman's phone
  });
  it("delete removes the account, person and placeholders", () => {
    L.deleteMyAccount(w, AYMAN);
    expect(L.getAccount(w, AYMAN)).toBeUndefined();
    expect(L.getPerson(w, "p_hassan")).toBeUndefined();
    expect(L.getPerson(w, "p_ayman")).toBeUndefined();
    expect(L.getPerson(w, "p_sara")).toBeDefined(); // claimed by Sara, survives
  });
});
