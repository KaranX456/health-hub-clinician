import { describe, expect, test } from "bun:test";
import { severityTone, sourceLabel } from "./clinical-badges";

describe("clinical color coding", () => {
  test("numeric severity bands are green, amber then red", () => {
    expect([1, 2, 3].map((value) => severityTone(value))).toEqual(["ok", "ok", "ok"]);
    expect([4, 5, 6].map((value) => severityTone(value))).toEqual(["warn", "warn", "warn"]);
    expect([7, 8, 9, 10].map((value) => severityTone(value))).toEqual([
      "danger",
      "danger",
      "danger",
      "danger",
    ]);
    expect(severityTone(0)).toBe("neutral");
    expect(severityTone(11)).toBe("neutral");
  });

  test("existing clinical severity words keep their meaning", () => {
    expect(severityTone("emergency")).toBe("danger");
    expect(severityTone("caution")).toBe("warn");
    expect(severityTone("low")).toBe("ok");
  });

  test("source labels are readable", () => {
    expect(sourceLabel("patient_logged")).toBe("Patient logged");
    expect(sourceLabel("patient_reported")).toBe("Patient check-in");
  });
});
