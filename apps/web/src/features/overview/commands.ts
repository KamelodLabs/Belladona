import { go, open } from "./store";

/** The three actions of the palette, also bound to Alt N, Alt U and Alt P. */
export function newConversation(text?: string) {
  const id = crypto.randomUUID();
  // A new conversation reads its draft under its own address.
  if (text) sessionStorage.setItem("draft:new-" + id, text);
  go("/assistant/new/" + id);
}

export function uploadDocuments() {
  go("/library");
  // The library mounts its file input after this task.
  const pick = (tries: number) => {
    const input = document.querySelector<HTMLInputElement>(
      "main input[type=file]",
    );
    if (input) input.click();
    else if (tries) requestAnimationFrame(() => pick(tries - 1));
  };
  pick(30);
}

export function newDeadline() {
  go("/calendar");
  open("edit", { kind: "task" });
}

/** Opens the agent with the typed words waiting in the composer. */
export const ask = (text: string) => newConversation(text);
