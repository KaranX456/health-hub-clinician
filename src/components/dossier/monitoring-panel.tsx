import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Activity, AlertTriangle, Moon, Pill } from "lucide-react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import type {
  CrisisEscalation,
  Medication,
  MedicationReminderLog,
  SleepLog,
  WellbeingCheckin,
} from "@/lib/db";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { SeverityBadge, ToneBadge } from "@/components/clinical-badges";
import { EmptyState, PanelSkeleton, PanelTitle, SymptomsPanel } from "./records-panels";
import { summarizeMedicationAdherence } from "./medication-adherence";

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString();
}

export function LongitudinalMonitoringPanel({ patientId }: { patientId: string }) {
  const qc = useQueryClient();

  const crises = useQuery({
    queryKey: ["crisis_escalations", patientId],
    queryFn: async (): Promise<CrisisEscalation[]> => {
      const { data, error } = await supabase
        .from("crisis_escalations")
        .select("id, patient_id, severity, status")
        .eq("patient_id", patientId);
      if (error) throw error;
      return (data ?? []) as CrisisEscalation[];
    },
  });

  const updateCrisis = useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string;
      status: "human_handoff" | "resolved";
    }) => {
      const { error } = await supabase.rpc("doctor_update_crisis", {
        p_id: id,
        p_status: status,
      });
      if (error) throw error;
    },
    onSuccess: (_data, variables) => {
      toast.success(
        variables.status === "resolved"
          ? "Crisis escalation marked resolved"
          : "Crisis escalation acknowledged",
      );
      qc.invalidateQueries({ queryKey: ["crisis_escalations", patientId] });
      qc.invalidateQueries({ queryKey: ["roster"] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const checkins = useQuery({
    queryKey: ["wellbeing_checkins", patientId],
    queryFn: async (): Promise<WellbeingCheckin[]> => {
      const { data, error } = await supabase
        .from("wellbeing_checkins")
        .select("id, patient_id, mood_rating, notes, created_at")
        .eq("patient_id", patientId)
        .order("created_at", { ascending: true, nullsFirst: false });
      if (error) throw error;
      return (data ?? []) as WellbeingCheckin[];
    },
  });

  const meds = useQuery({
    queryKey: ["active_medications", patientId],
    queryFn: async (): Promise<Medication[]> => {
      const { data, error } = await supabase
        .from("medications")
        .select(
          "id, patient_id, drug_name, dosage, frequency, active, pills_remaining, pills_counted_at",
        )
        .eq("patient_id", patientId)
        .eq("active", true);
      if (error) throw error;
      return (data ?? []) as Medication[];
    },
  });

  const sleep = useQuery({
    queryKey: ["sleep_logs", patientId],
    queryFn: async (): Promise<SleepLog[]> => {
      const { data, error } = await supabase
        .from("sleep_logs")
        .select("night_of, hours, quality")
        .eq("patient_id", patientId)
        .order("night_of", { ascending: false })
        .limit(14);
      if (error) throw error;
      return (data ?? []) as SleepLog[];
    },
  });

  const medicationIds = (meds.data ?? []).map((medication) => medication.id);
  const adherence = useQuery({
    queryKey: ["medication_adherence", patientId, medicationIds],
    enabled: medicationIds.length > 0,
    queryFn: async () => {
      const now = new Date();
      const cutoff = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
      const { data, error } = await supabase
        .from("medication_reminder_logs")
        .select("medication_id, scheduled_for, sent_at, confirmed_at")
        .in("medication_id", medicationIds)
        .gte("scheduled_for", cutoff.toISOString());
      if (error) throw error;
      return summarizeMedicationAdherence(
        (data ?? []) as MedicationReminderLog[],
        now,
      );
    },
  });

  const openCrises = (crises.data ?? []).filter(
    (c) => (c.status ?? "").toLowerCase() !== "resolved",
  );

  const chartData = (checkins.data ?? [])
    .filter((c) => c.mood_rating != null)
    .map((c) => ({
      date: c.created_at ? new Date(c.created_at).toLocaleDateString() : "—",
      mood: Number(c.mood_rating),
    }));

  return (
    <div className="space-y-4">
      {openCrises.length > 0 && (
        <div className="rounded-lg border-2 border-destructive bg-destructive/10 p-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="size-5 text-destructive" />
            <h3 className="text-sm font-semibold text-destructive">
              {openCrises.length} open crisis escalation{openCrises.length > 1 ? "s" : ""}
            </h3>
          </div>
          <ul className="mt-2 space-y-2">
            {openCrises.map((c) => {
              const isOpen = (c.status ?? "").toLowerCase() === "open";
              return (
                <li key={c.id} className="flex flex-wrap items-center gap-2 text-sm">
                  <SeverityBadge severity={c.severity ?? null} />
                  <ToneBadge tone="warn">{c.status ?? "open"}</ToneBadge>
                  <div className="ml-auto flex flex-wrap items-center gap-2">
                    {isOpen && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={updateCrisis.isPending}
                        onClick={() =>
                          updateCrisis.mutate({ id: c.id, status: "human_handoff" })
                        }
                      >
                        Acknowledge
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={updateCrisis.isPending}
                      onClick={() => {
                        if (window.confirm("Mark this crisis escalation as resolved?")) {
                          updateCrisis.mutate({ id: c.id, status: "resolved" });
                        }
                      }}
                    >
                      Mark resolved
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <Card>
        <CardHeader className="pb-3">
          <PanelTitle icon={Activity}>Mood trend</PanelTitle>
          <p className="text-xs text-muted-foreground">From patient wellbeing check-ins.</p>
        </CardHeader>
        <CardContent>
          {checkins.isLoading ? (
            <PanelSkeleton rows={3} />
          ) : !chartData.length ? (
            <EmptyState text="No wellbeing check-ins recorded." />
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis domain={[1, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="mood"
                    stroke="var(--primary)"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <SymptomsPanel patientId={patientId} />

      <Card>
        <CardHeader className="pb-3">
          <PanelTitle icon={Moon}>Sleep</PanelTitle>
          <p className="text-xs text-muted-foreground">Last 14 nights.</p>
        </CardHeader>
        <CardContent>
          {sleep.isLoading ? (
            <PanelSkeleton rows={3} />
          ) : sleep.error ? (
            <EmptyState text="Unable to load sleep logs." />
          ) : !sleep.data?.length ? (
            <EmptyState text="No sleep logs recorded." />
          ) : (
            <ul className="space-y-2">
              {sleep.data.map((night, index) => (
                <li
                  key={`${night.night_of ?? "unknown"}-${index}`}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-2 text-sm"
                >
                  <span className="font-medium">{night.night_of ?? "—"}</span>
                  <span className="text-muted-foreground">
                    {night.hours ?? "—"} hours · Quality {night.quality ?? "—"}/5
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <PanelTitle icon={Pill}>Medication adherence</PanelTitle>
          <p className="text-xs text-muted-foreground">
            Confirmed reminders for active medications over the last 14 days.
          </p>
        </CardHeader>
        <CardContent>
          {meds.isLoading ? (
            <PanelSkeleton rows={2} />
          ) : meds.error ? (
            <EmptyState text="Unable to load active medications." />
          ) : !meds.data?.length ? (
            <EmptyState text="No active medications." />
          ) : (
            <>
              <ul className="space-y-2">
                {meds.data.map((m) => {
                  const summary = adherence.data?.[m.id];
                  const total = summary?.total ?? 0;
                  const confirmed = summary?.confirmed ?? 0;
                  return (
                    <li
                      key={m.id}
                      className="flex flex-wrap items-center gap-2 rounded-md border border-border p-2 text-sm"
                    >
                      <span className="font-medium">{m.drug_name ?? "—"}</span>
                      <span className="text-muted-foreground">
                        {m.dosage ?? "—"} · {m.frequency ?? "—"}
                      </span>
                      <ToneBadge tone="ok">Active</ToneBadge>
                      <div className="w-full text-sm text-muted-foreground">
                        {adherence.isLoading ? (
                          "Loading reminders…"
                        ) : adherence.error ? (
                          "Unable to load reminder history."
                        ) : total === 0 ? (
                          "No reminders in the last 14 days"
                        ) : (
                          `${confirmed} of ${total} reminders confirmed`
                        )}
                      </div>
                      {m.pills_remaining != null && m.pills_counted_at && (
                        <p className="w-full text-xs text-muted-foreground">
                          {m.pills_remaining} pills counted on {formatDate(m.pills_counted_at)}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-3 text-xs text-muted-foreground">
                Unconfirmed does not necessarily mean missed.
              </p>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
