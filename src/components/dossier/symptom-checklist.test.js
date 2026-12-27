import { describe, expect, test } from "bun:test";
import { checklistAnswerLabel, groupChecklistItems } from "./symptom-checklist";

describe("patient-reported symptom checklist", () => {
  test("unanswered questions remain awaiting an answer", () => {
    expect(checklistAnswerLabel(null)).toBe("Awaiting answer");
    expect(checklistAnswerLabel("")).toBe("Awaiting answer");
  });
  test("answers display as Yes, No or Not sure", () => {
    expect(checklistAnswerLabel("yes")).toBe("Yes");
    expect(checklistAnswerLabel("no")).toBe("No");
    expect(checklistAnswerLabel("not_sure")).toBe("Not sure");
    expect(checklistAnswerLabel(true)).toBe("Yes");
    expect(checklistAnswerLabel(false)).toBe("No");
  });
  test("real questions group by condition while decoys stay separate in supplied position order", () => {
    const items = [
      { question: "First", condition_name: "Asthma", is_decoy: false, position: 1 },
      { question: "Control", condition_name: "Asthma", is_decoy: true, position: 2 },
      { question: "Third", condition_name: "Asthma", is_decoy: false, position: 3 },
      { question: "Other", condition_name: "Migraine", is_decoy: false, position: 4 },
    ];
    const result = groupChecklistItems(items);
    expect([...result.conditions.keys()]).toEqual(["Asthma", "Migraine"]);
    expect(result.conditions.get("Asthma").map(item => item.question)).toEqual(["First", "Third"]);
    expect(result.controls.map(item => item.question)).toEqual(["Control"]);
  });
});