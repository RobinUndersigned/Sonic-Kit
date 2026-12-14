import { createStore, type StoreApi } from "zustand/vanilla";
import { EMPTY_PROJECT } from "./project";
import type { Project } from "./project-types";

export type ProjectState = {
  project: Project;
};

/** Single source of truth for the arrangement. The audio engine and the UI subscribe to it. */
export type ProjectStore = StoreApi<ProjectState>;

export function createProjectStore(): ProjectStore {
  return createStore<ProjectState>()(() => ({ project: EMPTY_PROJECT }));
}
