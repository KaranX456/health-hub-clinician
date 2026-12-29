import type { MedicationReminderLog } from "@/lib/db";

export interface MedicationAdherenceSummary {
  confirmed: number;
  total: number;
}

export function summarizeMedicationAdherence(
  logs: MedicationReminderLog[],
  now = new Date(),
): Record<string, MedicationAdherenceSummary> {
  const nowTime = now.getTime();
  const cutoff = nowTime - 14 * 24 * 60 * 60 * 1000;
  const summaries: Record<string, MedicationAdherenceSummary> = {};

  for (const log of logs) {
    if (!log.scheduled_for) continue;
    const scheduledTime = new Date(log.scheduled_for).getTime();
    if (Number.isNaN(scheduledTime) || scheduledTime < cutoff || scheduledTime >= nowTime) {
      continue;
    }

    const summary = summaries[log.medication_id] ?? { confirmed: 0, total: 0 };
    summary.total += 1;
    if (log.confirmed_at != null) summary.confirmed += 1;
    summaries[log.medication_id] = summary;
  }

  return summaries;
}
