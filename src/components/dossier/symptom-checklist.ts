export interface SymptomChecklistItem {
  question: string | null;
  condition_name: string | null;
  is_decoy: boolean | null;
  answer: string | boolean | null;
  duration: string | number | null;
  frequency: string | number | null;
  position: number | null;
}

export interface DiagnosisCondition {
  condition_name: string | null;
}

export interface ConditionSymptomQuestion {
  condition_name: string | null;
  question: string | null;
  clinician_reviewed: boolean | null;
}

export interface ConditionQuestionGroup {
  conditionName: string;
  questions: ConditionSymptomQuestion[];
}

export interface RedditSymptomSuggestion {
  condition_name: string | null;
  term: string | null;
  posts_with_term: number | null;
  posts_about_condition: number | null;
}

export function normalizeConditionName(value: string | null) {
  return value?.trim().toLowerCase().replace(/\p{P}+$/gu, "").trim() ?? "";
}

export function groupConditionSymptomsForReview(
  diagnoses: DiagnosisCondition[],
  rows: ConditionSymptomQuestion[],
): ConditionQuestionGroup[] {
  const diagnosisConditions = new Set(
    diagnoses.map((diagnosis) => normalizeConditionName(diagnosis.condition_name)).filter(Boolean),
  );
  const groups = new Map<string, ConditionQuestionGroup>();

  for (const row of rows) {
    const conditionName = row.condition_name?.trim();
    const normalizedName = normalizeConditionName(row.condition_name);
    if (!conditionName || !normalizedName || !diagnosisConditions.has(normalizedName)) continue;

    const group = groups.get(normalizedName) ?? { conditionName, questions: [] };
    group.questions.push(row);
    groups.set(normalizedName, group);
  }

  return Array.from(groups.values()).filter((group) =>
    group.questions.some((question) => question.clinician_reviewed !== true),
  );
}

export function filterRedditSuggestionsForDiagnoses(
  diagnoses: DiagnosisCondition[],
  rows: RedditSymptomSuggestion[],
): RedditSymptomSuggestion[] {
  const conditions = new Set(
    diagnoses.map((diagnosis) => normalizeConditionName(diagnosis.condition_name)).filter(Boolean),
  );
  return rows.filter((row) => {
    const conditionName = normalizeConditionName(row.condition_name);
    return !!conditionName && conditions.has(conditionName) && !!row.term?.trim();
  });
}

export function checklistAnswerLabel(answer: SymptomChecklistItem["answer"]) {
  if (answer == null || answer === "") return "Awaiting answer";
  if (answer === true) return "Yes";
  if (answer === false) return "No";
  switch (answer.trim().toLowerCase()) {
    case "yes": return "Yes";
    case "no": return "No";
    default: return "Not sure";
  }
}

export function groupChecklistItems(items: SymptomChecklistItem[]) {
  const conditions = new Map<string, SymptomChecklistItem[]>();
  const controls: SymptomChecklistItem[] = [];
  for (const item of items) {
    if (item.is_decoy) {
      controls.push(item);
    } else {
      const name = item.condition_name?.trim() || "Other symptoms";
      const group = conditions.get(name) ?? [];
      group.push(item);
      conditions.set(name, group);
    }
  }
  return { conditions, controls };
}
