import { createContext } from "react";

/** Where a screen's `Header` draws itself inside the top bar of the shell. */
export const Slots = createContext<{
  title: HTMLElement | null;
  actions: HTMLElement | null;
  /** While held, the shell hides its own title. */
  claim: () => () => void;
} | null>(null);
