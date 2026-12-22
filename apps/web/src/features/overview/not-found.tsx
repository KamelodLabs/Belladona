import { CircleQuestionMark } from "lucide-react";
import { Button, EmptyState } from "@/shared/ui";
import { go } from "./store";
import { Header } from "./ui";

export function NotFound() {
  return (
    <>
      <Header title="No encontrado" />
      <section className="notFound">
        <EmptyState
          icon={CircleQuestionMark}
          title="No encontramos esta página"
          action={
            <Button onClick={() => go("/cases")}>Ir a Expedientes</Button>
          }
        >
          El expediente o documento no existe, o no tienes acceso.
        </EmptyState>
      </section>
    </>
  );
}
