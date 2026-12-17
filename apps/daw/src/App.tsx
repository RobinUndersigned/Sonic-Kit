import { useState } from "react";
import { useStore } from "zustand";
import { BottomPanel } from "./components/BottomPanel";
import { ImportButton } from "./components/ImportButton";
import { ImportStatusLine, type ImportStatus } from "./components/ImportStatusLine";
import { TransportBar } from "./components/TransportBar";
import { useDaw } from "./daw-hooks";
import { useTransportShortcuts } from "./hooks/use-transport-shortcuts";
import { useWindowFileDropGuard } from "./hooks/use-window-file-drop-guard";
import { resolveTrackSelection } from "./project/project";
import type { TrackId } from "./project/project-types";
import { Timeline } from "./timeline/Timeline";

export function App() {
  const daw = useDaw();
  const [importStatus, setImportStatus] = useState<ImportStatus>({ kind: "idle" });
  const [trackSelection, setTrackSelection] = useState<TrackId | null>(null);
  // Falls back to the first track, so the effects of a track are shown right after the import.
  const selectedTrackId = useStore(daw.store, ({ project }) => resolveTrackSelection(project, trackSelection));

  useTransportShortcuts();
  useWindowFileDropGuard();

  async function importFiles(files: File[], start: number) {
    setImportStatus({ kind: "importing", fileCount: files.length });

    try {
      setImportStatus({ kind: "imported", result: await daw.importAudioFiles(files, start) });
    } catch (error) {
      setImportStatus({ kind: "failed", message: error instanceof Error ? error.message : String(error) });
    }
  }

  return (
    <main className="flex h-dvh flex-col gap-4 p-4 md:p-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-cyan-300">sonic-kit</p>
          <h1 className="text-2xl font-semibold tracking-tight text-white">DAW</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <TransportBar />
          <ImportButton
            disabled={importStatus.kind === "importing"}
            onImport={files => void importFiles(files, 0)}
          />
        </div>
      </header>
      <Timeline
        selectedTrackId={selectedTrackId}
        onSelectTrack={setTrackSelection}
        onDropFiles={(files, start) => void importFiles(files, start)}
      />
      <BottomPanel selectedTrackId={selectedTrackId} onSelectTrack={setTrackSelection} />
      <ImportStatusLine status={importStatus} />
    </main>
  );
}
