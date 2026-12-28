import { expect, test, vi } from "vitest";
import { httpRecognize, recognizePort } from "./recognize-port";

test("recognition is a server command on the document", async () => {
  const request = vi.fn<typeof fetch>(
    async () => new Response(null, { status: 204 }),
  );
  await httpRecognize("https://api.test", request).recognize("a/1");
  expect(request.mock.calls[0]![0]).toBe(
    "https://api.test/v1/documents/a%2F1/recognize",
  );
  expect(recognizePort).toBeUndefined();
});
