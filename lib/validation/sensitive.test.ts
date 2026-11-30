import { describe, expect, it } from "vitest";
import { detectSensitive } from "./sensitive";

describe("sensitive-data detector", () => {
  it("Egyptian mobile", () => {
    expect(detectSensitive("call me on 01012345678")).toEqual(["phone"]);
    expect(detectSensitive("+20 101 234 5678")).toEqual(["phone"]);
    expect(detectSensitive("رقمي ٠١١٢٣٤٥٦٧٨٩")).toEqual(["phone"]);
  });
  it("national ID (14 digits)", () => {
    expect(detectSensitive("ID 29001011234567")).toEqual(["nationalId"]);
  });
  it("passport-like", () => {
    expect(detectSensitive("passport A12345678 renewal")).toEqual(["passport"]);
  });
  it("email", () => {
    expect(detectSensitive("write to someone@example.com")).toEqual(["email"]);
  });
  it("ordinary text is fine", () => {
    expect(detectSensitive("Anyone know a pediatrician in Heliopolis? Need it by 3pm, 2 kids")).toEqual([]);
  });
});
