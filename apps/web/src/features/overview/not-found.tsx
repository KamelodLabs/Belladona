import { CircleQuestionMark } from "lucide-react";
import { Button, EmptyState } from "@/shared/ui";
import { go, useApp } from "./store";
import { Header } from "./ui";

export function NotFound() {
  // A guest's only way out is what was shared with them.
  const { p } = useApp();
  return (
    <>
      <Header title="No encontrado" />
      <section className="notFound">
        <EmptyState
          icon={CircleQuestionMark}
          title="No encontramos esta página"
          action={
            <Button onClick={() => go(p.guest ? "/library" : "/cases")}>
              {p.guest ? "Ir a Documentos" : "Ir a Expedientes"}
            </Button>
          }
        >
          El expediente o documento no existe, o no tienes acceso.
        </EmptyState>
      </section>
    </>
  );
}
