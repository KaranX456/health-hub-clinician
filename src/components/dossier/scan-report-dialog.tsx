import { useEffect, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { draftLabRows, emptyLabDraft, labReportPayload, type LabReportDraft } from "./lab-report-drafts";

export function ScanReportDialog({ patientId }: { patientId: string }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [text, setText] = useState("");
  const [rows, setRows] = useState<LabReportDraft[]>([]);
  const [checked, setChecked] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState("");
  const [scanError, setScanError] = useState("");
  const generation = useRef(0);
  const worker = useRef<{ terminate: () => Promise<unknown> } | null>(null);

  useEffect(() => {
    if (!image) { setPreview(""); return; }
    const url = URL.createObjectURL(image);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);
  useEffect(() => () => {
    generation.current += 1;
    void worker.current?.terminate().catch(() => {});
  }, []);

  const clear = () => {
    generation.current += 1;
    void worker.current?.terminate().catch(() => {});
    worker.current = null;
    setImage(null); setText(""); setRows([]); setChecked(false);
    setScanning(false); setProgress(""); setScanError("");
  };

  const scan = async (file: File) => {
    clear();
    if (!file.type.startsWith("image/")) {
      setScanError("Choose a photo or image file"); return;
    }
    const current = generation.current;
    setImage(file); setScanning(true);
    let activeWorker: Awaited<ReturnType<typeof import("tesseract.js")["createWorker"]>> | undefined;
    try {
      // Dynamic import and File input keep OCR entirely in the browser.
      const { createWorker } = await import("tesseract.js");
      activeWorker = await createWorker("eng", 1, {
        cacheMethod: "none",
        logger: (message) => {
          if (current === generation.current) setProgress(`${message.status} ${Math.round(message.progress * 100)}%`);
        },
      });
      if (current !== generation.current) return;
      worker.current = activeWorker;
      const result = await activeWorker.recognize(file);
      if (current !== generation.current) return;
      setText(result.data.text); setRows(draftLabRows(result.data.text));
    } catch (error) {
      if (current === generation.current) setScanError(error instanceof Error ? error.message : "Could not read this image. Try a clearer photo.");
    } finally {
      await activeWorker?.terminate().catch(() => {});
      if (current === generation.current) { worker.current = null; setScanning(false); }
    }
  };

  const save = useMutation({
    mutationFn: async () => {
      const payload = labReportPayload(patientId, rows, checked);
      const { error } = await supabase.from("lab_results").insert(payload);
      if (error) throw error;
    },
    onSuccess: async () => {
      setOpen(false); clear(); toast.success("Lab results added");
      await qc.invalidateQueries({ queryKey: ["lab_results", patientId] });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const update = (index: number, field: keyof LabReportDraft, value: string) => {
    setRows((existing) => existing.map((row, i) => i === index ? { ...row, [field]: value } : row));
    setChecked(false); save.reset();
  };

  return (
    <Dialog open={open} onOpenChange={(next) => {
      if (save.isPending) return;
      setOpen(next); if (!next) clear(); save.reset();
    }}>
      <DialogTrigger asChild><Button type="button" size="sm" variant="outline">Scan report</Button></DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-5xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Scan report</DialogTitle>
          <DialogDescription>Read a photo on this device. The image is never uploaded or stored. Only reviewed results are saved.</DialogDescription>
        </DialogHeader>
        <Label htmlFor="scan-report-image">Take a photo or choose an image</Label>
        <Input id="scan-report-image" type="file" accept="image/*" disabled={scanning || save.isPending} onChange={(event) => {
          const file = event.target.files?.[0]; event.target.value = "";
          if (file) void scan(file);
        }} />
        {scanning && <p role="status" className="flex items-center gap-2 text-sm"><Loader2 className="size-4 animate-spin" />Reading report… {progress}</p>}
        {scanError && <p role="alert" className="text-sm text-destructive">{scanError}</p>}
        {preview && <div className="grid min-w-0 gap-6 md:grid-cols-2">
          <div className="min-w-0 space-y-3">
            <div className="aspect-[3/4] overflow-auto rounded-md border border-border bg-card"><img src={preview} alt="Report being reviewed" className="h-full w-full object-contain" /></div>
            <Label htmlFor="scan-raw-text">Raw text</Label>
            <Textarea id="scan-raw-text" readOnly value={text} rows={8} />
          </div>
          <form className="min-w-0 space-y-4" onSubmit={(event) => { event.preventDefault(); save.mutate(); }}>
            <p className="text-sm text-muted-foreground">OCR can be wrong or omit results. Correct, add or remove rows and enter each result date. Missing values and units are left blank.</p>
            <fieldset disabled={scanning || save.isPending} className="min-w-0 space-y-4">
              {rows.map((row, index) => <div key={index} className="space-y-3 rounded-md border border-border p-3">
                <div className="flex items-center justify-between gap-2"><span className="text-sm font-medium">Result {index + 1}</span><Button type="button" size="sm" variant="ghost" aria-label={`Remove result ${index + 1}`} onClick={() => { setRows((existing) => existing.filter((_, i) => i !== index)); setChecked(false); }}>Remove</Button></div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {([ ["test_name", "Test name"], ["value", "Value"], ["unit", "Unit"], ["reference_range", "Reference range (optional)"], ["recorded_at", "Result date"] ] as const).map(([field, label]) => <div key={field} className="min-w-0 space-y-1">
                    <Label htmlFor={`scan-${index}-${field}`}>{label}</Label>
                    <Input id={`scan-${index}-${field}`} type={field === "recorded_at" ? "date" : "text"} required={field !== "reference_range"} value={row[field]} onChange={(event) => update(index, field, event.target.value)} />
                  </div>)}
                </div>
              </div>)}
              {!scanning && <Button type="button" variant="outline" onClick={() => { setRows((existing) => [...existing, emptyLabDraft()]); setChecked(false); }}>Add row</Button>}
              <div className="flex items-center gap-2"><Checkbox id="scan-reviewed" checked={checked} onCheckedChange={(value) => setChecked(value === true)} /><Label htmlFor="scan-reviewed">I checked these against the report</Label></div>
            </fieldset>
            {save.isError && <p role="alert" className="text-sm text-destructive">{save.error.message}</p>}
            <DialogFooter>
              <Button type="button" variant="outline" disabled={save.isPending} onClick={() => { setOpen(false); clear(); }}>Cancel</Button>
              <Button type="submit" disabled={scanning || save.isPending || !checked || !rows.length}>{save.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}Save lab results</Button>
            </DialogFooter>
          </form>
        </div>}
      </DialogContent>
    </Dialog>
  );
}
