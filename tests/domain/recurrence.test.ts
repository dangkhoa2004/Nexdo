import { describe, expect, it } from "vitest";
import { advanceAfterCompletion, nextOccurrence, occurrencesInRange } from "@/domain/recurrence";
import type { RecurrenceRule } from "@/domain/types";

const rule = (over: Partial<RecurrenceRule>): RecurrenceRule => ({
  frequency: "daily",
  interval: 1,
  weekdays: [],
  endDate: null,
  ...over,
});

describe("nextOccurrence", () => {
  it("daily: next calendar day strictly after the given day", () => {
    expect(nextOccurrence(rule({}), "2026-03-10", "2026-03-10")).toBe("2026-03-11");
  });

  it("custom interval: every N days anchored on the anchor date", () => {
    const r = rule({ frequency: "custom", interval: 3 });
    expect(nextOccurrence(r, "2026-03-01", "2026-03-01")).toBe("2026-03-04");
    expect(nextOccurrence(r, "2026-03-01", "2026-03-04")).toBe("2026-03-07");
    expect(nextOccurrence(r, "2026-03-01", "2026-03-05")).toBe("2026-03-07");
  });

  it("never returns a date before the anchor", () => {
    expect(nextOccurrence(rule({}), "2026-05-01", "2026-03-01")).toBe("2026-05-01");
  });

  it("weekly: selected weekdays within the interval", () => {
    // 2026-03-02 is a Monday. Mon + Wed, every week.
    const r = rule({ frequency: "weekly", weekdays: [3, 1] });
    expect(nextOccurrence(r, "2026-03-02", "2026-03-02")).toBe("2026-03-04");
    expect(nextOccurrence(r, "2026-03-02", "2026-03-04")).toBe("2026-03-09");
  });

  it("weekly with interval 2 skips the off week", () => {
    const r = rule({ frequency: "weekly", interval: 2, weekdays: [1] });
    expect(nextOccurrence(r, "2026-03-02", "2026-03-02")).toBe("2026-03-16");
  });

  it("weekdays frequency: Monday to Friday, skipping the weekend", () => {
    const r = rule({ frequency: "weekdays", weekdays: [] });
    // 2026-03-06 is a Friday.
    expect(nextOccurrence(r, "2026-03-02", "2026-03-06")).toBe("2026-03-09");
  });

  it("monthly: keeps the anchor day and clamps to shorter months", () => {
    const r = rule({ frequency: "monthly" });
    // Anchor 31 Jan 2026 -> 28 Feb -> 31 Mar.
    expect(nextOccurrence(r, "2026-01-31", "2026-01-31")).toBe("2026-02-28");
    expect(nextOccurrence(r, "2026-01-31", "2026-02-28")).toBe("2026-03-31");
  });

  it("monthly leap year clamps to 29 February", () => {
    const r = rule({ frequency: "monthly" });
    expect(nextOccurrence(r, "2028-01-31", "2028-01-31")).toBe("2028-02-29");
  });

  it("monthly with interval 3", () => {
    const r = rule({ frequency: "monthly", interval: 3 });
    expect(nextOccurrence(r, "2026-01-15", "2026-01-15")).toBe("2026-04-15");
  });

  it("returns null once the end date has passed", () => {
    const r = rule({ endDate: "2026-03-11" });
    expect(nextOccurrence(r, "2026-03-10", "2026-03-10")).toBe("2026-03-11");
    expect(nextOccurrence(r, "2026-03-10", "2026-03-11")).toBeNull();
  });
});

describe("advanceAfterCompletion (missed occurrences are skipped, not backfilled)", () => {
  it("completing on time advances to the next occurrence", () => {
    const r = rule({ frequency: "daily" });
    expect(advanceAfterCompletion(r, "2026-03-10", "2026-03-10", "2026-03-10").nextDueDate).toBe(
      "2026-03-11",
    );
  });

  it("completing late jumps past every missed occurrence to after today", () => {
    const r = rule({ frequency: "daily" });
    // Due 10 March, completed on 15 March: next is 16 March, not 11 March.
    expect(advanceAfterCompletion(r, "2026-03-10", "2026-03-10", "2026-03-15").nextDueDate).toBe(
      "2026-03-16",
    );
  });

  it("a rule that ends with the completed occurrence returns null", () => {
    const r = rule({ frequency: "daily", endDate: "2026-03-10" });
    expect(
      advanceAfterCompletion(r, "2026-03-10", "2026-03-10", "2026-03-10").nextDueDate,
    ).toBeNull();
  });
});

describe("occurrencesInRange", () => {
  it("lists every Thursday and Saturday of a month, including the stored one", () => {
    const weekly = rule({ frequency: "weekly", weekdays: [4, 6] });
    expect(
      occurrencesInRange(weekly, "2026-12-17", "2026-12-17", "2026-12-01", "2026-12-31"),
    ).toEqual(["2026-12-17", "2026-12-19", "2026-12-24", "2026-12-26", "2026-12-31"]);
  });

  it("finds occurrences after a stored date that is before the window", () => {
    const weekly = rule({ frequency: "weekly", weekdays: [4, 6] });
    expect(
      occurrencesInRange(weekly, "2026-12-17", "2026-12-17", "2027-01-01", "2027-01-10"),
    ).toEqual(["2027-01-02", "2027-01-07", "2027-01-09"]);
  });

  it("returns nothing before the stored date or after the rule ends", () => {
    const weekly = rule({ frequency: "weekly", weekdays: [4, 6], endDate: "2026-12-20" });
    expect(
      occurrencesInRange(weekly, "2026-12-17", "2026-12-17", "2026-12-01", "2026-12-16"),
    ).toEqual([]);
    expect(
      occurrencesInRange(weekly, "2026-12-17", "2026-12-17", "2026-12-18", "2026-12-31"),
    ).toEqual(["2026-12-19"]);
  });
});
