import { go, open } from "./store";

/** The three actions of the palette, also bound to Alt N, Alt U and Alt P. */
export function newConversation() {
  go("/assistant/new/" + crypto.randomUUID());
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
export function ask(text: string) {
  if (text) {
    sessionStorage.setItem("draft:general", text);
    sessionStorage.removeItem("draft:general:context");
  }
  newConversation();
}
