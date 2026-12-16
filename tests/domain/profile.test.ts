import { describe, expect, it } from "vitest";
import { ProfileValidationError, validateProfile, windowTitle } from "@/domain/profile";

const TODAY = "2026-03-10";

function issuesOf(fn: () => unknown) {
  try {
    fn();
  } catch (e) {
    if (e instanceof ProfileValidationError) return e.issues;
    throw e;
  }
  throw new Error("expected a validation error");
}

describe("profile", () => {
  it("trims and collapses whitespace in the name", () => {
    expect(validateProfile({ name: "  Dang   Khoa ", birthDate: "2004-05-20" }, TODAY)).toEqual({
      name: "Dang Khoa",
      birthDate: "2004-05-20",
    });
  });

  it("requires a name", () => {
    expect(
      issuesOf(() => validateProfile({ name: "   ", birthDate: "2004-05-20" }, TODAY)),
    ).toEqual({ name: "Enter your name." });
  });

  it("rejects dates that do not exist, are in the future, or are before 1900", () => {
    for (const birthDate of ["", "2004-02-30", "2004-13-01", "20040520"]) {
      expect(issuesOf(() => validateProfile({ name: "A", birthDate }, TODAY)).birthDate).toMatch(
        /valid date/,
      );
    }
    expect(
      issuesOf(() => validateProfile({ name: "A", birthDate: "2026-03-11" }, TODAY)).birthDate,
    ).toMatch(/future/);
    expect(
      issuesOf(() => validateProfile({ name: "A", birthDate: "1899-12-31" }, TODAY)).birthDate,
    ).toMatch(/1900/);
  });

  it("accepts a leap day and today", () => {
    expect(validateProfile({ name: "A", birthDate: "2004-02-29" }, TODAY).birthDate).toBe(
      "2004-02-29",
    );
    expect(validateProfile({ name: "A", birthDate: TODAY }, TODAY).birthDate).toBe(TODAY);
  });

  it("builds the window title", () => {
    expect(windowTitle(null)).toBe("Nexdo");
    expect(windowTitle({ name: "Khoa", birthDate: "2004-05-20" })).toBe("Nexdo | Khoa");
  });
});
