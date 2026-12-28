import { expect, test, vi } from "vitest";
import { localRepository } from "../overview/repository";
import { sample } from "../overview/sample";
import { httpFirm, localFirm } from "./port";
import { httpVendor, localVendor } from "./vendor";

const memory = () => {
  let raw: string | null = null;
  return {
    getItem: () => raw,
    setItem: (_: string, v: string) => void (raw = v),
  } as unknown as Storage;
};

const memoryRepository = () => {
  const disk = memory();
  return localRepository(() => disk, sample);
};

test("a request is recorded here, in order, and needs a detail", async () => {
  const disk = memory();
  const store = localRepository(() => disk, sample);
  const port = localVendor(store);
  expect(await port.send({ kind: "sales", detail: "SSO" })).toBe("recorded");
  await port.send({ kind: "error", detail: "Festivo mal puesto" });
  const kept = JSON.parse((await store.preferences()).vendorRequests!);
  expect(kept.map((r: { kind: string }) => r.kind)).toEqual(["sales", "error"]);
  await expect(
    port.send({ kind: "coverage", detail: " " }),
  ).rejects.toMatchObject({ code: "invalid" });
});

test("the HTTP adapter posts the request", async () => {
  const request = vi.fn<typeof fetch>(
    async () => new Response(null, { status: 204 }),
  );
  const port = httpVendor("https://api.test", request);
  expect(await port.send({ kind: "jurisdiction", detail: "Perú" })).toBe(
    "sent",
  );
  expect(request).toHaveBeenCalledWith(
    "https://api.test/v1/vendor-requests",
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ kind: "jurisdiction", detail: "Perú" }),
    }),
  );
});

test("the full calendar comes from the server only", async () => {
  const request = vi.fn<typeof fetch>(async () =>
    Response.json({ items: [{ date: "2027-01-01", name: "Año Nuevo" }] }),
  );
  expect(localFirm(memoryRepository()).holidays).toBeUndefined();
  expect(
    await httpFirm("https://api.test", request).holidays!("cdmx", 2027),
  ).toEqual([{ date: "2027-01-01", name: "Año Nuevo" }]);
  expect(request.mock.calls[0]![0]).toBe(
    "https://api.test/v1/jurisdictions/cdmx/holidays?year=2027",
  );
});
