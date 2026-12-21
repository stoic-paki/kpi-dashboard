// components/UploadCsv.tsx
"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Result =
  | { kind: "success"; text: string }
  | { kind: "error"; text: string; details: string[] };

const TEMPLATE =
  "store,date,sales,target,activations,upgrades,accessories,laborHours\n" +
  "Downtown,2026-12-01,4200,4000,12,5,380,48\n" +
  "Downtown,2026-12-02,3900,4000,10,4,310,48\n";

const shortDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

export default function UploadCsv() {
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // lets the same file be picked again
    if (!file) return;

    setBusy(true);
    setResult(null);
    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body });
      const data = await res.json().catch(() => null);

      if (res.ok && data?.ok) {
        const stores = data.storesCreated
          ? `, ${data.storesCreated} new store${data.storesCreated === 1 ? "" : "s"} added`
          : "";
        setResult({
          kind: "success",
          text: `Imported ${data.rows} rows from ${shortDate(data.from)} to ${shortDate(data.to)}${stores}.`,
        });
        router.refresh();
      } else {
        const details: string[] = data?.errors ?? ["Upload failed."];
        const extra = (data?.errorCount ?? details.length) - details.length;
        if (extra > 0) details.push(`And ${extra} more.`);
        setResult({
          kind: "error",
          text: "Nothing was imported. Fix these and try again.",
          details,
        });
      }
    } catch {
      setResult({
        kind: "error",
        text: "Could not reach the server.",
        details: [],
      });
    } finally {
      setBusy(false);
    }
  }

  function downloadTemplate() {
    const url = URL.createObjectURL(new Blob([TEMPLATE], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "kpi-template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={onFile}
      />
      <button
        className="pill"
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? "Uploading..." : "Upload CSV"}
      </button>
      <button className="pill" type="button" onClick={downloadTemplate}>
        Template
      </button>

      {result && (
        <div
          className="card fixed bottom-4 right-4 z-50 max-w-sm text-sm"
          role="status"
        >
          <div className="flex items-start justify-between gap-4">
            <p
              className="font-medium"
              style={{
                color: result.kind === "success" ? "var(--good)" : "var(--bad)",
              }}
            >
              {result.text}
            </p>
            <button
              type="button"
              aria-label="Dismiss"
              className="muted"
              onClick={() => setResult(null)}
            >
              ✕
            </button>
          </div>
          {result.kind === "error" && result.details.length > 0 && (
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {result.details.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}