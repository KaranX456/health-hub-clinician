import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const EMPTY_LAB_FORM = {
  test_name: "",
  value: "",
  unit: "",
  recorded_at: "",
  reference_range: "",
};

export function AddLabResultDialog({ patientId }: { patientId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_LAB_FORM);

  const update = (field: keyof typeof EMPTY_LAB_FORM, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const save = useMutation({
    mutationFn: async () => {
      const testName = form.test_name.trim();
      const value = form.value.trim();
      const unit = form.unit.trim();
      if (!testName || !value || !unit || !form.recorded_at) {
        throw new Error("Test name, value, unit and result date are required");
      }

      const { error } = await supabase.from("lab_results").insert({
        patient_id: patientId,
        test_name: testName,
        value,
        unit,
        recorded_at: new Date(form.recorded_at).toISOString(),
        reference_range: form.reference_range.trim() || null,
        ingestion_path: "manual",
        reviewed_and_corrected: true,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      setOpen(false);
      setForm(EMPTY_LAB_FORM);
      toast.success("Lab result added");
      await qc.invalidateQueries({ queryKey: ["lab_results", patientId] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) save.reset();
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" size="sm">Add lab result</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add lab result</DialogTitle>
          <DialogDescription>Enter the result exactly as shown on the report.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          autoComplete="off"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="lab-test-name">Test name</Label>
              <Input
                id="lab-test-name"
                list="lab-test-name-options"
                required
                value={form.test_name}
                onChange={(event) => update("test_name", event.target.value)}
              />
              <datalist id="lab-test-name-options">
                <option value="HbA1c" />
                <option value="Fasting glucose" />
              </datalist>
            </div>
            <div className="space-y-2">
              <Label htmlFor="lab-value">Value</Label>
              <Input
                id="lab-value"
                required
                value={form.value}
                onChange={(event) => update("value", event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lab-unit">Unit</Label>
              <Input
                id="lab-unit"
                list="lab-unit-options"
                required
                value={form.unit}
                onChange={(event) => update("unit", event.target.value)}
              />
              <datalist id="lab-unit-options">
                <option value="%" />
                <option value="mg/dL" />
                <option value="mmol/L" />
              </datalist>
            </div>
            <div className="space-y-2">
              <Label htmlFor="lab-recorded-at">Result date</Label>
              <Input
                id="lab-recorded-at"
                type="date"
                required
                value={form.recorded_at}
                onChange={(event) => update("recorded_at", event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lab-reference-range">Reference range (optional)</Label>
              <Input
                id="lab-reference-range"
                value={form.reference_range}
                onChange={(event) => update("reference_range", event.target.value)}
              />
            </div>
          </div>
          {save.isError && (
            <p role="alert" className="text-sm text-destructive">{save.error.message}</p>
          )}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
              Save lab result
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

const EMPTY_HISTORY_FORM = {
  condition_name: "",
  icd10_code: "",
  status: "",
  diagnosed_date: "",
  notes: "",
};

export function AddHistoryDialog({ patientId }: { patientId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_HISTORY_FORM);

  const update = (field: keyof typeof EMPTY_HISTORY_FORM, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const save = useMutation({
    mutationFn: async () => {
      const conditionName = form.condition_name.trim();
      if (!conditionName) throw new Error("Condition name is required");

      const { error } = await supabase.from("medical_history").insert({
        patient_id: patientId,
        condition_name: conditionName,
        icd10_code: form.icd10_code.trim() || null,
        status: form.status.trim() || null,
        diagnosed_date: form.diagnosed_date || null,
        notes: form.notes.trim() || null,
        ingestion_path: "structured_form",
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      setOpen(false);
      setForm(EMPTY_HISTORY_FORM);
      toast.success("Medical history added");
      await qc.invalidateQueries({ queryKey: ["medical_history", patientId] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) save.reset();
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" size="sm">Add history</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add history</DialogTitle>
          <DialogDescription>Add a condition to the patient&apos;s medical history.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="history-condition">Condition name</Label>
              <Input
                id="history-condition"
                required
                value={form.condition_name}
                onChange={(event) => update("condition_name", event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="history-icd10">ICD-10 code (optional)</Label>
              <Input
                id="history-icd10"
                value={form.icd10_code}
                onChange={(event) => update("icd10_code", event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="history-status">Status (optional)</Label>
              <Input
                id="history-status"
                value={form.status}
                onChange={(event) => update("status", event.target.value)}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="history-diagnosed-date">Diagnosed date (optional)</Label>
              <Input
                id="history-diagnosed-date"
                type="date"
                value={form.diagnosed_date}
                onChange={(event) => update("diagnosed_date", event.target.value)}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="history-notes">Notes (optional)</Label>
              <Textarea
                id="history-notes"
                rows={3}
                value={form.notes}
                onChange={(event) => update("notes", event.target.value)}
              />
            </div>
          </div>
          {save.isError && (
            <p role="alert" className="text-sm text-destructive">{save.error.message}</p>
          )}
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
              Save history
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
