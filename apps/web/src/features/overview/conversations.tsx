// `/assistant/all`: every conversation, searchable.
import { useState } from "react";
import { SquarePen } from "lucide-react";
import { Button } from "@/shared/ui";
import { Conversations, rows } from "../agent";
import { newConversation } from "./commands";
import { useApp } from "./store";
import { Header } from "./ui";

export function AllConversations() {
  const { list, get } = useApp();
  const [now] = useState(() => Date.now());
  const matters = list("case");
  return (
    <>
      <Header title="Conversaciones">
        <Button
          variant="primary"
          icon={SquarePen}
          onClick={() => newConversation()}
        >
          Nueva conversación
        </Button>
      </Header>
      <Conversations
        rows={rows(
          list("chat").filter((c) => c.messages?.length),
          (id) => get(id)?.name ?? "",
          now,
          (id) => matters.find((m) => m.id === id)?.place,
        )}
        matters={matters.map((m) => ({ id: m.id, name: m.name }))}
      />
    </>
  );
}
