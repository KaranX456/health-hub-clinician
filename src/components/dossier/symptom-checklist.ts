export interface SymptomChecklistItem {
  question: string | null;
  condition_name: string | null;
  is_decoy: boolean | null;
  answer: string | boolean | null;
  duration: string | number | null;
  frequency: string | number | null;
  position: number | null;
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