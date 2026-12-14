import { useRef } from "react";

type ImportButtonProps = {
  disabled: boolean;
  onImport: (files: File[]) => void;
};

/** Opens the file picker for audio files. */
export function ImportButton({ disabled, onImport }: ImportButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="audio/*"
        multiple
        hidden
        data-testid="import-input"
        onChange={event => {
          const files = Array.from(event.currentTarget.files ?? []);

          // Allows importing the same file again.
          event.currentTarget.value = "";

          if (files.length > 0) {
            onImport(files);
          }
        }}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={disabled}
        className="rounded-xl bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:bg-white/20 disabled:opacity-40"
      >
        Import audio
      </button>
    </>
  );
}
