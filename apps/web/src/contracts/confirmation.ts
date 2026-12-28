import type { Confirmation } from "./agent";
import type { Entity } from "./entities";

type InChat = { chatId: string };
type OnCard = InChat & { turnId: string; confirmationId: string };

/** What a person decides about an action the agent waits on. */
export type ConfirmationCommand =
  | (OnCard & {
      type: "confirm";
      /** Whether the outbound part goes too, when it is optional. */
      send: boolean;
      /** Deadlines as the person corrected them. */
      items?: Confirmation["items"];
    })
  | (OnCard & { type: "request"; send: boolean })
  | (OnCard & { type: "cancel" })
  /** The approver's answer, from the inbox. */
  | (InChat & { type: "approve" | "reject"; noticeId: string })
  /** A person starts a paused run again: this one and no other. */
  | (InChat & { type: "resume" });

export type ConfirmationResult = {
  /** The conversation as stored after the decision. */
  chat: Entity;
  /** Ids of the tasks the confirmation created. */
  tasks: string[];
};
