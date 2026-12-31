export interface LabReportDraft {
  test_name: string;
  value: string;
  unit: string;
  reference_range: string;
  recorded_at: string;
}

export function emptyLabDraft(): LabReportDraft {
  return { test_name: "", value: "", unit: "", reference_range: "", recorded_at: "" };
}

// Only copy explicit text. Do not infer units from the test name or use a
// reference-range number as the result. Dates are entered during review.
export function draftLabRows(text: string): LabReportDraft[] {
  const rows: LabReportDraft[] = [];
  for (const line of text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)) {
    const match = line.match(/^(.+?)\s+([<>≤≥]?\s*\d+(?:[.,]\d+)?)(?=\s|$)(.*)$/);
    if (!match) continue;
    const name = (match[1] ?? "").trim().replace(/[:|]+$/, "").trim();
    const tail = (match[3] ?? "").trim();
    // A range is not a result; ignore headers and standalone report dates.
    if (!/[a-zA-Z]/.test(name) || /^[-–—]\s*\d/.test(tail)) continue;
    const unitMatch = tail.match(/^(%|(?:mg|g|ng|pg|µg|μg|ug|mmol|mol|µmol|μmol|umol|mEq|IU|U|mIU|fL|pL)(?:\/(?:dL|L|mL))?)(?=\s|$)/);
    const unit = unitMatch?.[1] ?? "";
    const remainder = unit ? tail.slice(unit.length).trim() : tail;
    const range = remainder.match(/^(?:\(?\s*)?([<>≤≥]?\s*\d+(?:[.,]\d+)?\s*[-–—]\s*\d+(?:[.,]\d+)?)/)?.[1] ?? "";
    rows.push({ ...emptyLabDraft(), test_name: name, value: (match[2] ?? "").trim(), unit, reference_range: range });
  }
  return rows.length ? rows : [emptyLabDraft()];
}

export function labReportPayload(patientId: string, rows: LabReportDraft[], checked: boolean) {
  if (!checked) throw new Error("Check these results against the report before saving");
  if (!rows.length) throw new Error("Add at least one lab result");
  return rows.map((row) => {
    const test_name = row.test_name.trim();
    const value = row.value.trim();
    const unit = row.unit.trim();
    const date = new Date(`${row.recorded_at}T00:00:00.000Z`);
    if (!test_name || !value || !unit || !/^\d{4}-\d{2}-\d{2}$/.test(row.recorded_at) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== row.recorded_at) {
      throw new Error("Test name, value, unit and a valid result date are required on every row");
    }
    return { patient_id: patientId, test_name, value, unit, reference_range: row.reference_range.trim() || null, recorded_at: date.toISOString(), ingestion_path: "photo_ocr" as const, reviewed_and_corrected: true };
  });
}
