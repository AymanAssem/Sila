import { describe, expect, it } from "vitest";
import { favorSchema, phoneSchema } from "./schemas";

describe("schemas", () => {
  it("normalises Egyptian phone numbers to E.164", () => {
    expect(phoneSchema.parse("010 1234 5678")).toBe("+201012345678");
    expect(phoneSchema.parse("+20 10 1234 5678")).toBe("+201012345678");
    expect(phoneSchema.parse("00201012345678")).toBe("+201012345678");
    expect(phoneSchema.safeParse("12").success).toBe(false);
  });
  it("validates favors", () => {
    const ok = { body: "Need a ride", category: "travel", maxDegree: 1, circleIds: ["c"], expiresIn: "6h" };
    expect(favorSchema.safeParse(ok).success).toBe(true);
    expect(favorSchema.safeParse({ ...ok, body: "hey" }).success).toBe(false);
    expect(favorSchema.safeParse({ ...ok, body: "x".repeat(281) }).success).toBe(false);
    expect(favorSchema.safeParse({ ...ok, circleIds: [] }).success).toBe(false);
  });
});
