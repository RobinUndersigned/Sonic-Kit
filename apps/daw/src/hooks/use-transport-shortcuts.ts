import { useEffect } from "react";
import { useDaw } from "../daw-hooks";

const TEXT_INPUT_TYPES = new Set(["email", "number", "password", "search", "tel", "text", "url"]);

/** Space plays and pauses, Home jumps to the beginning. Text fields keep both keys. */
export function useTransportShortcuts(): void {
  const { engine } = useDaw();

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isShortcut(event)) {
        return;
      }

      if (event.code === "Space") {
        // Also prevents scrolling and the click of a focused button, which would toggle the transport a second time.
        event.preventDefault();

        if (event.repeat) {
          return;
        }

        if (engine.getTransportState().isPlaying) {
          engine.pause();
        } else {
          engine.play();
        }
      } else if (event.key === "Home") {
        event.preventDefault();
        engine.seek(0);
      }
    };

    // Firefox clicks a focused button on the release of Space, even if the press was prevented.
    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.code === "Space" && isShortcut(event)) {
        event.preventDefault();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [engine]);
}

function isShortcut(event: KeyboardEvent): boolean {
  return !event.defaultPrevented && !event.altKey && !event.ctrlKey && !event.metaKey && !isTextField(event.target);
}

function isTextField(target: EventTarget | null): boolean {
  if (target instanceof HTMLInputElement) {
    return TEXT_INPUT_TYPES.has(target.type);
  }

  return (
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}
