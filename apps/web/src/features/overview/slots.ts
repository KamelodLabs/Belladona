import { createContext } from "react";

/** Where a screen's `Header` draws itself inside the top bar of the shell. */
export const Slots = createContext<{
  title: HTMLElement | null;
  actions: HTMLElement | null;
  /** A phone shows the title alone, without the path to it. */
  phone: boolean;
  /** While held, the shell hides its own title. */
  claim: () => () => void;
} | null>(null);
