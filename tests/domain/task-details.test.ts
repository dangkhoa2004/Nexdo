import { describe, expect, it } from "vitest";
import {
  attachmentFileName,
  isDetailOverdue,
  linkDisplayName,
  parseLink,
} from "@/domain/task-details";
import { parseTime } from "@/components/ui/TimePicker";

describe("detail rules", () => {
  it("flags unfinished assignments and exams past their deadline", () => {
    const base = { kind: "assignment" as const, dueDate: "2026-03-09", status: "todo" as const };
    expect(isDetailOverdue(base, "2026-03-10")).toBe(true);
    expect(isDetailOverdue({ ...base, status: "done" }, "2026-03-10")).toBe(false);
    expect(isDetailOverdue({ ...base, dueDate: "2026-03-10" }, "2026-03-10")).toBe(false);
    expect(isDetailOverdue({ ...base, kind: "note" }, "2026-03-10")).toBe(false);
  });

  it("names stored files by id and keeps only a safe extension", () => {
    const id = "0b7a3c2e-1d4f-4a6b-9c8d-7e6f5a4b3c2d";
    expect(attachmentFileName(id, "Bài tập.DOCX")).toBe(`${id}.docx`);
    expect(attachmentFileName(id, "archive.tar.gz")).toBe(`${id}.gz`);
    expect(attachmentFileName(id, "no extension")).toBe(id);
    expect(attachmentFileName(id, "evil.p/../x")).toBe(id);
    expect(attachmentFileName(id, ".hidden")).toBe(id);
  });
});

describe("24-hour time entry", () => {
  it("reads typed times", () => {
    expect(parseTime("7")).toBe("07:00");
    expect(parseTime("730")).toBe("07:30");
    expect(parseTime("1930")).toBe("19:30");
    expect(parseTime("19:05")).toBe("19:05");
    expect(parseTime("8.15")).toBe("08:15");
    expect(parseTime("23:59")).toBe("23:59");
  });

  it("rejects what is not a time", () => {
    expect(parseTime("")).toBeNull();
    expect(parseTime("24:00")).toBeNull();
    expect(parseTime("12:60")).toBeNull();
    expect(parseTime("abc")).toBeNull();
  });
});

describe("links", () => {
  it("accepts web addresses and full Windows paths", () => {
    expect(parseLink("https://example.com/a?b=1")).toEqual({
      kind: "web",
      target: "https://example.com/a?b=1",
    });
    expect(parseLink('"D:\\Tài liệu\\HSK2\\Giáo trình.pdf"')).toEqual({
      kind: "path",
      target: "D:\\Tài liệu\\HSK2\\Giáo trình.pdf",
    });
    expect(parseLink("C:/Users/me/Desktop")).toEqual({
      kind: "path",
      target: "C:\\Users\\me\\Desktop",
    });
    expect(parseLink("\\\\server\\share\\plan.docx")?.kind).toBe("path");
  });

  it("rejects anything else", () => {
    expect(parseLink("abc")).toBeNull();
    expect(parseLink("file:///C:/x.exe")).toBeNull();
    expect(parseLink("javascript:alert(1)")).toBeNull();
    expect(parseLink("relative\\path.txt")).toBeNull();
    expect(parseLink("C:\\a|b")).toBeNull();
  });

  it("names a link after its site or its last path part", () => {
    expect(linkDisplayName({ kind: "web", target: "https://example.com/vocab/hsk2" })).toBe(
      "example.com · hsk2",
    );
    expect(linkDisplayName({ kind: "path", target: "D:\\Docs\\plan.pdf" })).toBe("plan.pdf");
  });
});
