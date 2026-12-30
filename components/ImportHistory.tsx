
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type ImportBatch = {
  id: string;
  filename: string;
  importedAt: string;
  rowCount: number;
};

export default function ImportHistory() {
  const router = useRouter();

  const [imports, setImports] = useState<ImportBatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError] = useState("");

  const loadImports = useCallback(async () => {
    try {
      setError("");

      const response = await fetch("/api/imports");
      const data = await response.json();

      if (!response.ok || !data.ok) {
        throw new Error(data.error || "Could not load import history.");
      }

      setImports(data.imports);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadImports();
  }, [loadImports]);

  async function deleteImport(batch: ImportBatch) {
    const confirmed = window.confirm(
      `Delete "${batch.filename}"?\n\nIts imported data will be removed and previous dashboard values restored where available. This cannot be undone.`
    );

    if (!confirmed) return;

    setDeleting(batch.id);
    setError("");

    try {
      const response = await fetch(`/api/imports/${batch.id}`, {
        method: "DELETE",
      });

      const data = await response.json();

      if (!response.ok || !data.ok) {
        throw new Error(data.error || "Could not delete this import.");
      }

      await loadImports();
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Deletion failed."
      );
    } finally {
      setDeleting(null);
    }
  }

  return (
    <section className="card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">CSV import history</h2>
          <p className="muted text-sm">
            View and manage previously uploaded files.
          </p>
        </div>

        <button className="pill" onClick={() => void loadImports()}>
          Refresh
        </button>
      </div>

      {error && (
        <p className="text-sm" style={{ color: "var(--bad)" }}>
          {error}
        </p>
      )}

      {loading ? (
        <p className="muted text-sm">Loading imports...</p>
      ) : imports.length === 0 ? (
        <p className="muted text-sm">No CSV imports yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="muted">
              <tr>
                <th className="pb-3 pr-4">Filename</th>
                <th className="pb-3 pr-4">Uploaded</th>
                <th className="pb-3 pr-4">Rows</th>
                <th className="pb-3 text-right">Action</th>
              </tr>
            </thead>

            <tbody>
              {imports.map((batch) => (
                <tr
                  key={batch.id}
                  style={{ borderTop: "1px solid var(--border)" }}
                >
                  <td className="py-3 pr-4 font-medium">
                    {batch.filename}
                  </td>

                  <td className="muted py-3 pr-4 whitespace-nowrap">
                    {new Date(batch.importedAt).toLocaleString()}
                  </td>

                  <td className="py-3 pr-4">{batch.rowCount}</td>

                  <td className="py-3 text-right">
                    <button
                      className="pill"
                      style={{
                        color: "var(--bad)",
                        opacity: deleting === batch.id ? 0.5 : 1,
                      }}
                      disabled={deleting !== null}
                      onClick={() => void deleteImport(batch)}
                    >
                      {deleting === batch.id ? "Deleting..." : "Delete"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
