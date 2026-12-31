import { describe, expect, test } from "bun:test";
import {
  checklistAnswerLabel,
  filterRedditSuggestionsForDiagnoses,
  groupChecklistItems,
  groupConditionSymptomsForReview,
} from "./symptom-checklist";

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

  test("question lists match diagnoses ignoring case and trailing punctuation", () => {
    const groups = groupConditionSymptomsForReview(
      [{ condition_name: "Asthma" }, { condition_name: "Migraine." }],
      [
        { condition_name: "asthma:", question: "Do you wheeze?", clinician_reviewed: false },
        { condition_name: "Migraine", question: "Do you have aura?", clinician_reviewed: false },
        { condition_name: "Other", question: "Unrelated", clinician_reviewed: false },
      ],
    );
    expect(groups.map((group) => group.conditionName)).toEqual(["asthma:", "Migraine"]);
    expect(groups[0].questions.map((question) => question.question)).toEqual(["Do you wheeze?"]);
  });

  test("Reddit suggestions match only current diagnosis conditions case-insensitively", () => {
    const rows = [
      { condition_name: "Anxiety", term: "worry", posts_with_term: 12, posts_about_condition: 80 },
      { condition_name: "Other", term: "unrelated", posts_with_term: 4, posts_about_condition: 20 },
      { condition_name: "anxiety", term: "", posts_with_term: 1, posts_about_condition: 80 },
    ];
    const result = filterRedditSuggestionsForDiagnoses([{ condition_name: "ANXIETY" }], rows);
    expect(result.map((row) => row.term)).toEqual(["worry"]);
  });

  test("fully approved question lists are omitted", () => {
    const groups = groupConditionSymptomsForReview(
      [{ condition_name: "Asthma" }],
      [
        { condition_name: "Asthma", question: "Approved", clinician_reviewed: true },
        { condition_name: "Asthma", question: "Also approved", clinician_reviewed: true },
      ],
    );
    expect(groups).toEqual([]);
  });
});
