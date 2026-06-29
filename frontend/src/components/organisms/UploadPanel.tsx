import { useState, useCallback } from "react";
import { Upload, AlertCircle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { TransactionsTable } from "@/components/organisms/TransactionsTable";
import { api, type ExtractionPreview } from "@/api/client";

type State =
  | { phase: "idle" }
  | { phase: "loading" }
  | { phase: "preview"; data: ExtractionPreview }
  | { phase: "saving"; data: ExtractionPreview }
  | { phase: "saved"; date: string }
  | { phase: "error"; message: string; raw?: string };

type Props = { onSaved?: () => void };

export function UploadPanel({ onSaved }: Props) {
  const [state, setState] = useState<State>({ phase: "idle" });
  const [dragging, setDragging] = useState(false);

  const handleFile = useCallback(async (file: File) => {
    setState({ phase: "loading" });
    try {
      const preview = await api.upload(file);
      setState({ phase: "preview", data: preview });
    } catch (err: any) {
      const detail = err.detail ?? {};
      if (detail.error === "parse_failed") {
        setState({ phase: "error", message: "Could not extract data from image.", raw: detail.raw });
      } else if (detail.error === "vision_unavailable") {
        setState({ phase: "error", message: "Vision API is unreachable. Check your OLLAMA_API_URL." });
      } else {
        setState({ phase: "error", message: err.message ?? "Upload failed." });
      }
    }
  }, []);

  const handleConfirm = async () => {
    if (state.phase !== "preview") return;
    const { data } = state;
    setState({ phase: "saving", data });
    try {
      const res = await api.confirm(data);
      setState({ phase: "saved", date: res.date });
      onSaved?.();
    } catch (err: any) {
      const detail = err.detail ?? {};
      if (detail.error === "duplicate_date") {
        setState({ phase: "error", message: `Date ${detail.existing_date} already exists in the database.` });
      } else {
        setState({ phase: "error", message: err.message ?? "Save failed." });
      }
    }
  };

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  if (state.phase === "preview" || state.phase === "saving") {
    const { data } = state;
    return (
      <div className="space-y-4">
        <p className="text-sm text-slate-500">
          Extracted from <span className="font-semibold text-slate-800 dark:text-slate-200">{data.date}</span>. Review and confirm.
        </p>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TransactionsTable type="BUY" rows={data.buys} />
          <TransactionsTable type="SELL" rows={data.sells} />
        </div>
        <div className="flex gap-2">
          <Button onClick={handleConfirm} disabled={state.phase === "saving"}>
            {state.phase === "saving" ? "Saving..." : "Confirm & Save"}
          </Button>
          <Button
            variant="outline"
            onClick={() => setState({ phase: "idle" })}
            disabled={state.phase === "saving"}
          >
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  if (state.phase === "saved") {
    return (
      <div className="space-y-3">
        <Alert className="border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-900/20">
          <CheckCircle2 className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-700 dark:text-green-400">
            Saved trading data for {state.date}.
          </AlertDescription>
        </Alert>
        <Button variant="outline" onClick={() => setState({ phase: "idle" })}>
          Upload Another
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {state.phase === "error" && (
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            {state.message}
            {state.raw && (
              <details className="mt-2">
                <summary className="cursor-pointer text-xs">Raw model output</summary>
                <pre className="mt-1 max-h-40 overflow-auto rounded bg-black/10 p-2 text-xs">{state.raw}</pre>
              </details>
            )}
          </AlertDescription>
        </Alert>
      )}
      <label
        className={cn(
          "flex cursor-pointer flex-col items-center gap-3 rounded-lg border-2 border-dashed p-10 transition-colors",
          dragging
            ? "border-blue-400 bg-blue-50 dark:border-blue-500 dark:bg-blue-900/20"
            : "border-slate-300 hover:border-slate-400 dark:border-slate-600"
        )}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={handleDrop}
      >
        {state.phase === "loading" ? (
          <p className="text-sm text-slate-500">Extracting data from image...</p>
        ) : (
          <>
            <Upload className="h-8 w-8 text-slate-400" />
            <p className="text-sm text-slate-500">Drag & drop an image, or click to browse</p>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); }}
            />
          </>
        )}
      </label>
    </div>
  );
}
