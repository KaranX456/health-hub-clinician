import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardList, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { EmptyState, PanelSkeleton, PanelTitle } from "./records-panels";
import {
  checklistAnswerLabel,
  filterRedditSuggestionsForDiagnoses,
  groupChecklistItems,
  groupConditionSymptomsForReview,
  normalizeConditionName,
  type ConditionQuestionGroup,
  type ConditionSymptomQuestion,
  type DiagnosisCondition,
  type RedditSymptomSuggestion,
  type SymptomChecklistItem,
} from "./symptom-checklist";

export function PatientReportedSymptomsPanel({
  patientId,
  diagnoses,
  latestDiagnoses,
}: {
  patientId: string;
  diagnoses: DiagnosisCondition[];
  latestDiagnoses: DiagnosisCondition[];
}) {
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

  const diagnosisKey = diagnoses
    .map((diagnosis) => normalizeConditionName(diagnosis.condition_name))
    .filter(Boolean)
    .sort()
    .join("|");
  const questionListsQueryKey = ["condition_symptoms", patientId, diagnosisKey] as const;
  const questionLists = useQuery({
    queryKey: questionListsQueryKey,
    enabled: !!diagnosisKey,
    retry: false,
    queryFn: async (): Promise<ConditionQuestionGroup[]> => {
      const { data, error } = await supabase
        .from("condition_symptoms")
        .select("condition_name, question, clinician_reviewed");
      if (error) throw error;
      return groupConditionSymptomsForReview(
        diagnoses,
        (data ?? []) as ConditionSymptomQuestion[],
      );
    },
  });

  const approve = useMutation({
    mutationFn: async (conditionName: string) => {
      const { error } = await supabase.rpc("approve_condition_symptoms", {
        p_condition: conditionName,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Question list approved");
      await qc.invalidateQueries({ queryKey: questionListsQueryKey });
    },
    onError: (error: Error) => toast.error(error.message),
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
        {questionLists.isError ? (
          <section aria-label="Question lists to approve" className="space-y-2">
            <h3 className="text-sm font-semibold">Question lists to approve</h3>
            <p role="alert" className="text-sm text-destructive">{questionLists.error.message}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={questionLists.isFetching}
              onClick={() => questionLists.refetch()}
            >
              Retry question lists
            </Button>
          </section>
        ) : questionLists.isLoading ? (
          <section aria-label="Question lists to approve" className="space-y-2">
            <h3 className="text-sm font-semibold">Question lists to approve</h3>
            <PanelSkeleton rows={2} />
          </section>
        ) : !!questionLists.data?.length ? (
          <section aria-label="Question lists to approve" className="space-y-3 rounded-lg border border-border p-3">
            <h3 className="text-sm font-semibold">Question lists to approve</h3>
            <div className="space-y-3">
              {questionLists.data.map((group) => (
                <section
                  key={group.conditionName}
                  aria-label={`${group.conditionName} question list`}
                  className="rounded-md border border-border"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
                    <h4 className="text-sm font-semibold">{group.conditionName}</h4>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={approve.isPending}
                      onClick={() => approve.mutate(group.conditionName)}
                    >
                      {approve.isPending && approve.variables === group.conditionName && (
                        <Loader2 className="mr-2 size-4 animate-spin" />
                      )}
                      Approve list
                    </Button>
                  </div>
                  <ul className="divide-y divide-border px-3">
                    {group.questions.map((item, index) => (
                      <li key={`${item.question}-${index}`} className="py-2 text-sm">
                        {item.question ?? "Question unavailable"}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
            {approve.isError && (
              <p role="alert" className="text-sm text-destructive">{approve.error.message}</p>
            )}
          </section>
        ) : null}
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
        <RedditSuggestionsBlock patientId={patientId} diagnoses={latestDiagnoses} />
      </CardContent>
    </Card>
  );
}

function RedditSuggestionsBlock({
  patientId,
  diagnoses,
}: {
  patientId: string;
  diagnoses: DiagnosisCondition[];
}) {
  const qc = useQueryClient();
  const diagnosisKey = diagnoses
    .map((diagnosis) => normalizeConditionName(diagnosis.condition_name))
    .filter(Boolean)
    .sort()
    .join("|");

  const suggestions = useQuery({
    queryKey: ["reddit_symptom_suggestions", patientId, diagnosisKey],
    enabled: !!diagnosisKey,
    retry: false,
    queryFn: async (): Promise<RedditSymptomSuggestion[]> => {
      const { data, error } = await supabase
        .from("reddit_symptom_suggestions")
        .select("condition_name, term, posts_with_term, posts_about_condition")
        .eq("status", "pending");
      if (error) throw error;
      return filterRedditSuggestionsForDiagnoses(
        diagnoses,
        (data ?? []) as RedditSymptomSuggestion[],
      );
    },
  });

  const review = useMutation({
    mutationFn: async ({
      conditionName,
      term,
      accept,
    }: {
      conditionName: string;
      term: string;
      accept: boolean;
    }) => {
      const { error } = await supabase.rpc("review_reddit_suggestion", {
        p_condition: conditionName,
        p_term: term,
        p_accept: accept,
      });
      if (error) throw error;
    },
    onSuccess: async (_data, variables) => {
      toast.success(variables.accept ? "Suggestion accepted" : "Suggestion rejected");
      await qc.invalidateQueries({ queryKey: ["reddit_symptom_suggestions", patientId] });
      await qc.invalidateQueries({ queryKey: ["condition_symptoms", patientId] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (!diagnosisKey) return null;
  if (!suggestions.isLoading && !suggestions.isError && !suggestions.data?.length) return null;

  return (
    <section aria-label="Suggestions from Reddit" className="space-y-3 rounded-lg border border-border p-3">
      <div>
        <h3 className="text-sm font-semibold">Suggestions from Reddit</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Community mentions, not medical evidence. Accepting adds this question for all patients with this condition.
        </p>
      </div>
      {suggestions.isLoading ? (
        <PanelSkeleton rows={2} />
      ) : suggestions.isError ? (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-destructive">{suggestions.error.message}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={suggestions.isFetching}
            onClick={() => suggestions.refetch()}
          >
            Retry suggestions
          </Button>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {suggestions.data?.map((item) => {
            if (!item.condition_name || !item.term) return null;
            const isReviewing =
              review.isPending &&
              review.variables?.conditionName === item.condition_name &&
              review.variables?.term === item.term;
            return (
              <li key={`${item.condition_name}-${item.term}`} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    {item.term}: mentioned in {item.posts_with_term ?? 0} of {item.posts_about_condition ?? 0} posts
                  </p>
                  <p className="text-xs text-muted-foreground">{item.condition_name}</p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={review.isPending}
                    onClick={() => review.mutate({ conditionName: item.condition_name!, term: item.term!, accept: true })}
                  >
                    {isReviewing && review.variables?.accept && <Loader2 className="mr-2 size-4 animate-spin" />}
                    Accept
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={review.isPending}
                    onClick={() => review.mutate({ conditionName: item.condition_name!, term: item.term!, accept: false })}
                  >
                    {isReviewing && !review.variables?.accept && <Loader2 className="mr-2 size-4 animate-spin" />}
                    Reject
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {review.isError && <p role="alert" className="text-sm text-destructive">{review.error.message}</p>}
    </section>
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
