import type { DifferentialDiagnosis } from "@/lib/db";

export interface DiagnosisRunGroup {
  generatedAt: string | null;
  rows: DifferentialDiagnosis[];
}

export interface DiagnosisRuns {
  latest: DifferentialDiagnosis[];
  history: DiagnosisRunGroup[];
}

function byRank(a: DifferentialDiagnosis, b: DifferentialDiagnosis): number {
  return (a.rank ?? Number.POSITIVE_INFINITY) - (b.rank ?? Number.POSITIVE_INFINITY);
}

/**
 * Splits a patient's differential diagnoses into the newest run (all rows sharing
 * the newest generated_at) and earlier runs grouped by generated_at, newest first.
 * Rows without a generated_at are treated as one undated latest run.
 */
export function splitDiagnosisRuns(diagnoses: DifferentialDiagnosis[]): DiagnosisRuns {
  let newest = "";
  for (const d of diagnoses) {
    const generatedAt = d.generated_at;
    if (generatedAt && generatedAt > newest) newest = generatedAt;
  }

  if (!newest) {
    return { latest: [...diagnoses].sort(byRank), history: [] };
  }

  const latest = diagnoses.filter((d) => d.generated_at === newest).sort(byRank);

  const groups = new Map<string, DifferentialDiagnosis[]>();
  for (const d of diagnoses) {
    if (d.generated_at === newest) continue;
    const key = d.generated_at ?? "";
    const bucket = groups.get(key);
    if (bucket) bucket.push(d);
    else groups.set(key, [d]);
  }

  const history: DiagnosisRunGroup[] = [...groups.entries()]
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([generatedAt, rows]) => ({
      generatedAt: generatedAt || null,
      rows: [...rows].sort(byRank),
    }));

  return { latest, history };
}

export function formatRunTime(generatedAt: string | null | undefined): string {
  if (!generatedAt) return "Unknown date";
  const date = new Date(generatedAt);
  return Number.isNaN(date.getTime()) ? "Unknown date" : date.toLocaleString();
}
