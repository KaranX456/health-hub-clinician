import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState, PanelSkeleton, PanelTitle } from "./records-panels";
import { checklistAnswerLabel, groupChecklistItems, type SymptomChecklistItem } from "./symptom-checklist";

export function PatientReportedSymptomsPanel({ patientId }: { patientId: string }) {
  const qc = useQueryClient();
  const queryKey = ["symptom_checklists", patientId];
  const checklist = useQuery({
    queryKey,
    retry: false,
    queryFn: async () => {
      const latest = await supabase
        .from("symptom_checklists")
        .select("id, created_at")
        .eq("patient_id", patientId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (latest.error) throw latest.error;
      if (!latest.data) return null;

      const items = await supabase
        .from("symptom_checklist_items")
        .select("question, condition_name, is_decoy, answer, duration, frequency, position")
        .eq("checklist_id", latest.data.id)
        .order("position", { ascending: true, nullsFirst: false });
      if (items.error) throw items.error;
      return (items.data ?? []) as SymptomChecklistItem[];
    },
  });

  const send = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc("create_symptom_checklist", {
        p_patient_id: patientId,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Symptom checklist sent");
      await qc.invalidateQueries({ queryKey });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const { conditions, controls } = groupChecklistItems(checklist.data ?? []);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <PanelTitle icon={ClipboardList}>Patient-reported symptoms</PanelTitle>
          <Button type="button" size="sm" disabled={send.isPending} onClick={() => send.mutate()}>
            {send.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
            Send symptom checklist
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          Patient-reported. A signal only, not a diagnosis. Question list not yet clinician-reviewed.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {send.isError && <p role="alert" className="text-sm text-destructive">{send.error.message}</p>}
        {checklist.isLoading ? (
          <div role="status" aria-label="Loading patient-reported symptoms"><PanelSkeleton rows={3} /></div>
        ) : checklist.isError ? (
          <div className="space-y-2">
            <p role="alert" className="text-sm text-destructive">{checklist.error.message}</p>
            <Button type="button" variant="outline" size="sm" disabled={checklist.isFetching} onClick={() => checklist.refetch()}>
              Retry checklist
            </Button>
          </div>
        ) : !checklist.data ? (
          <EmptyState text="No symptom checklist sent for this patient yet." />
        ) : !checklist.data.length ? (
          <EmptyState text="The latest symptom checklist has no questions yet." />
        ) : (
          <>
            {Array.from(conditions, ([name, items]) => (
              <section key={name} aria-label={name}>
                <h3 className="mb-1 text-sm font-semibold">{name}</h3>
                <ChecklistQuestions items={items} />
              </section>
            ))}
            {!!controls.length && (
              <section aria-label="Control questions" className="rounded-lg bg-muted/40 p-3">
                <h3 className="mb-1 text-sm font-semibold text-muted-foreground">Control questions</h3>
                <ChecklistQuestions items={controls} />
              </section>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function ChecklistQuestions({ items }: { items: SymptomChecklistItem[] }) {
  return (
    <ul className="divide-y divide-border">
      {items.map((item, index) => (
        <li key={`${item.position}-${index}`} className="space-y-1 py-3">
          <div className="flex flex-wrap items-start justify-between gap-2 text-sm">
            <p className="min-w-0 flex-1 break-words">{item.question ?? "Question unavailable"}</p>
            <span className="shrink-0 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
              {checklistAnswerLabel(item.answer)}
            </span>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {item.duration != null && item.duration !== "" && <span>Duration: {item.duration}</span>}
            {item.frequency != null && item.frequency !== "" && <span>Frequency: {item.frequency}</span>}
          </div>
        </li>
      ))}
    </ul>
  );
}