import { describe, expect, test } from "bun:test";
import { summarizeMedicationAdherence } from "./medication-adherence";

const now = new Date("2026-12-29T12:00:00.000Z");
const log = (medication_id, scheduled_for, confirmed_at = null) => ({
  medication_id,
  scheduled_for,
  sent_at: scheduled_for,
  confirmed_at,
});

describe("medication adherence", () => {
  test("counts confirmed reminders per medication", () => {
    expect(
      summarizeMedicationAdherence(
        [
          log("med-1", "2026-12-28T09:00:00.000Z", "2026-12-28T09:05:00.000Z"),
          log("med-1", "2026-12-27T09:00:00.000Z"),
          log("med-2", "2026-12-26T09:00:00.000Z", "2026-12-26T09:05:00.000Z"),
        ],
        now,
      ),
    ).toEqual({
      "med-1": { confirmed: 1, total: 2 },
      "med-2": { confirmed: 1, total: 1 },
    });
  });

  test("counts only reminders scheduled in the past within the last 14 days", () => {
    expect(
      summarizeMedicationAdherence(
        [
          log("med-1", "2026-12-29T13:00:00.000Z"),
          log("med-1", "2026-12-10T09:00:00.000Z"),
          log("med-1", "2026-12-29T11:00:00.000Z"),
        ],
        now,
      ),
    ).toEqual({ "med-1": { confirmed: 0, total: 1 } });
  });

  test("returns no reminders when no eligible logs exist", () => {
    expect(summarizeMedicationAdherence([], now)).toEqual({});
  });
});
