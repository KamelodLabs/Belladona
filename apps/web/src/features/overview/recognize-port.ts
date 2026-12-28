/** Text recognition of a scanned file. Only a server can run it. */
import { apiBase } from "./config";
import { httpClient } from "./http-repository";

export type RecognizePort = {
  /** Resolves once the server stored the text on the document. */
  recognize(documentId: string): Promise<void>;
};

export function httpRecognize(
  baseUrl: string,
  request?: typeof fetch,
): RecognizePort {
  const { send } = httpClient(baseUrl, request);
  return {
    async recognize(id) {
      await send("POST", `documents/${encodeURIComponent(id)}/recognize`);
    },
  };
}

/** Missing locally: the control stays disabled and says why. */
export const recognizePort = apiBase ? httpRecognize(apiBase) : undefined;
