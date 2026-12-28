import {
  Briefcase,
  Building2,
  Calendar,
  FileText,
  MessageCircle,
} from "lucide-react";

export const destinations = [
  { href: "/assistant", label: "Agente", icon: MessageCircle },
  { href: "/cases", label: "Expedientes", icon: Briefcase },
  { href: "/library", label: "Documentos", icon: FileText },
  { href: "/calendar", label: "Agenda", icon: Calendar },
  { href: "/firm", label: "Despacho", icon: Building2 },
];

/** A guest reads the documents of one matter: the rest is not offered. */
export const destinationsFor = (guest?: string) =>
  guest ? destinations.filter((d) => d.href === "/library") : destinations;

/** The phone tab bar files a table review under Documentos, as its frame. */
export const phoneTab = (path: string) =>
  /^\/reviews\/(?!new\b)[^/]+/.test(path)
    ? "/library"
    : destination(path)?.href;

/** The destination a screen belongs to, by its first path segment. */
export function destination(path: string) {
  const [first = "assistant"] = path.split("/").filter(Boolean);
  const under: Record<string, string> = {
    reviews: "cases",
    studio: "library",
    compare: "library",
    read: "library",
  };
  const href = "/" + (under[first] ?? first);
  return destinations.find((d) => d.href === href);
}
