import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { Daw } from "./daw";
import { DawContext } from "./daw-hooks";
import "./index.css";

// Lives outside React, so that the audio session survives re-renders and the double effects of StrictMode.
const daw = new Daw();
const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("The page has no #root element to render the DAW into.");
}

createRoot(rootElement).render(
  <StrictMode>
    <DawContext value={daw}>
      <App />
    </DawContext>
  </StrictMode>,
);
