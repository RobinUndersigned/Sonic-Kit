import { useEffect } from "react";

/**
 * Keeps the browser from opening files that miss a drop target, which would leave the DAW and lose the project.
 * Drop targets prevent the default handling themselves.
 */
export function useWindowFileDropGuard(): void {
  useEffect(() => {
    const handleDrag = (event: DragEvent) => {
      if (event.defaultPrevented || !event.dataTransfer?.types.includes("Files")) {
        return;
      }

      event.preventDefault();
      event.dataTransfer.dropEffect = "none";
    };

    window.addEventListener("dragover", handleDrag);
    window.addEventListener("drop", handleDrag);

    return () => {
      window.removeEventListener("dragover", handleDrag);
      window.removeEventListener("drop", handleDrag);
    };
  }, []);
}
