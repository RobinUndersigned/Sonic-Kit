import type { ImportResult } from "../daw";

export type ImportStatus =
  | { kind: "idle" }
  | { kind: "importing"; fileCount: number }
  | { kind: "imported"; result: ImportResult }
  | { kind: "failed"; message: string };

type ImportStatusLineProps = {
  status: ImportStatus;
};

export function ImportStatusLine({ status }: ImportStatusLineProps) {
  const isError =
    status.kind === "failed" || (status.kind === "imported" && status.result.failedFileNames.length > 0);

  return (
    <p role="status" className={`text-sm ${isError ? "text-rose-300" : "text-slate-400"}`}>
      {getStatusText(status)}
    </p>
  );
}

function getStatusText(status: ImportStatus): string {
  switch (status.kind) {
    case "idle":
      return "Import audio files or drop them onto the timeline. Space plays and pauses, Home jumps to the start.";
    case "importing":
      return `Importing ${formatFileCount(status.fileCount)}…`;
    case "imported": {
      const { importedCount, failedFileNames } = status.result;
      const imported = `Imported ${formatFileCount(importedCount)}.`;

      return failedFileNames.length > 0 ? `${imported} Could not decode ${failedFileNames.join(", ")}.` : imported;
    }
    case "failed":
      return `Import failed: ${status.message}`;
  }
}

function formatFileCount(count: number): string {
  return count === 1 ? "1 file" : `${count} files`;
}
