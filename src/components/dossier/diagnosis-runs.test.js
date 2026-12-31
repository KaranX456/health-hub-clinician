import { describe, expect, test } from "bun:test";
import { formatRunTime, splitDiagnosisRuns } from "./diagnosis-runs";

const row = (id, rank, generated_at) => ({ id, rank, generated_at, condition_name: `C${id}` });

describe("differential diagnosis runs", () => {
  test("only the newest generated_at stays in the latest run, ordered by rank", () => {
    const { latest, history } = splitDiagnosisRuns([
      row("a", 2, "2026-01-02T10:00:00Z"),
      row("b", 1, "2026-01-02T10:00:00Z"),
      row("c", 1, "2026-01-01T09:00:00Z"),
    ]);
    expect(latest.map((r) => r.id)).toEqual(["b", "a"]);
    expect(history.map((g) => g.generatedAt)).toEqual(["2026-01-01T09:00:00Z"]);
    expect(history[0].rows.map((r) => r.id)).toEqual(["c"]);
  });

  test("earlier runs are grouped by generated_at, newest first", () => {
    const { history } = splitDiagnosisRuns([
      row("a", 1, "2026-01-03T00:00:00Z"),
      row("b", 1, "2026-01-01T00:00:00Z"),
      row("c", 1, "2026-01-02T00:00:00Z"),
      row("d", 2, "2026-01-01T00:00:00Z"),
    ]);
    expect(history.map((g) => g.generatedAt)).toEqual([
      "2026-01-02T00:00:00Z",
      "2026-01-01T00:00:00Z",
    ]);
    expect(history[1].rows.map((r) => r.id)).toEqual(["b", "d"]);
  });

  test("undated rows are all treated as the latest run", () => {
    const { latest, history } = splitDiagnosisRuns([row("a", 2, null), row("b", 1, null)]);
    expect(latest.map((r) => r.id)).toEqual(["b", "a"]);
    expect(history).toEqual([]);
  });

  test("formatRunTime falls back when there is no usable date", () => {
    expect(formatRunTime(null)).toBe("Unknown date");
    expect(formatRunTime("not-a-date")).toBe("Unknown date");
  });
});
