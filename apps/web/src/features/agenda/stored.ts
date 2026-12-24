/**
 * What the server would hand over besides the tasks: proposals read from a
 * document, pending recalculations and the rules of each forum. The local
 * adapter keeps them as preferences, so each entry is validated here.
 */
import { dayParts, type RecalcItem } from "./model";

type Check = (v: unknown) => boolean;
const text: Check = (v) => typeof v === "string";
const day: Check = (v) => typeof v === "string" && !!dayParts(v);
const num: Check = (v) => Number.isInteger(v);
const flag: Check = (v) => typeof v === "boolean";
const optional =
  (check: Check): Check =>
  (v) =>
    v === undefined || check(v);
const list =
  (item: Check): Check =>
  (v) =>
    Array.isArray(v) && v.every(item);
const object =
  (spec: Record<string, Check>): Check =>
  (v) =>
    !!v &&
    typeof v === "object" &&
    !Array.isArray(v) &&
    Object.keys(v).every((k) => Object.hasOwn(spec, k)) &&
    Object.entries(spec).every(([k, check]) =>
      check((v as Record<string, unknown>)[k]),
    );

export type Proposals = {
  docId: string;
  document: string;
  matter: string;
  context: string;
  items: {
    id: string;
    title: string;
    day: string;
    time?: string;
    type: string;
    basis: string;
    quote: string;
    page: number;
    unchecked?: boolean;
  }[];
};
export const isProposals = object({
  docId: text,
  document: text,
  matter: text,
  context: text,
  items: list(
    object({
      id: text,
      title: text,
      day,
      time: optional((v) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v as string)),
      type: text,
      basis: text,
      quote: text,
      page: num,
      unchecked: optional(flag),
    }),
  ),
}) as (v: unknown) => v is Proposals;

export type Recalculation = {
  id: string;
  type: "trigger" | "calendar";
  title: string;
  subtitle: string;
  cause: {
    label: string;
    from: string;
    to: string;
    source: string;
    number?: number;
  };
  items: (RecalcItem & { name: string; why: string })[];
  note: string;
};
export const isRecalculation = object({
  id: text,
  type: (v) => v === "trigger" || v === "calendar",
  title: text,
  subtitle: text,
  cause: object({
    label: text,
    from: text,
    to: text,
    source: text,
    number: optional(num),
  }),
  items: list(
    object({
      id: text,
      name: text,
      why: text,
      current: day,
      next: day,
      result: (v) => ["changes", "same", "kept_manual"].includes(v as string),
    }),
  ),
  note: text,
}) as (v: unknown) => v is Recalculation;

export type ForumRules = {
  matter: string;
  trigger: string;
  calendar: string;
  rules: {
    id: string;
    label: string;
    source: string;
    results: Record<string, { day: string; note: string }>;
  }[];
};
const result = object({ day, note: text });
export const isForumRules = object({
  matter: text,
  trigger: text,
  calendar: text,
  rules: list(
    object({
      id: text,
      label: text,
      source: text,
      results: (v) =>
        !!v &&
        typeof v === "object" &&
        Object.entries(v).every(([k, x]) => day(k) && result(x)),
    }),
  ),
}) as (v: unknown) => v is ForumRules;
