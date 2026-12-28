import { describe, expect, test } from "vitest";
import { localFirm, httpFirm } from "../firm/port";
import { localRepository } from "../overview/repository";
import { sample } from "../overview/sample";
import { httpUsage, localUsage } from "./port";
import { readUsage } from "./read";

const now = () => Date.parse("2027-01-12T10:00:00-06:00");
function store(change?: (data: Record<string, unknown>) => void) {
  const saved = new Map<string, string>();
  const repo = localRepository(
    () =>
      ({
        getItem: (k: string) => saved.get(k) ?? null,
        setItem: (k: string, v: string) => void saved.set(k, v),
      }) as Storage,
    () => {
      const db = sample();
      const usage = db.items.find((d) => d.id === "usage")!;
      if (usage.kind === "usage") {
        usage.data = { ...usage.data!, used: 100 };
        change?.(usage.data as never);
      }
      db.prefs.memberId = "ms";
      return db;
    },
  );
  const read = async () =>
    readUsage((await repo.list({ limit: 500 })).items, now())!;
  return { repo, read };
}
const buy = { type: "buy-reset", key: "k1" } as const;

describe("adaptador local de uso", () => {
  test("un restablecimiento se compra una vez por clave y queda en auditoría", async () => {
    const { repo, read } = store();
    const port = localUsage(repo, now);
    expect((await port.send(buy)).used).toBe(0);
    await port.send(buy);
    expect((await read()).receipts.filter((r) => r.id === "k1")).toHaveLength(
      1,
    );
    const firm = await repo.get("firm");
    expect(firm.kind === "firm" && firm.data!.audit.at(-1)!.verb).toBe(
      "compró un restablecimiento de uso",
    );
  });
  test("una tarjeta rechazada no cambia nada", async () => {
    const { repo, read } = store((d) => {
      d.card = { ...(d.card as object), refuses: true };
    });
    await expect(localUsage(repo, now).send(buy)).rejects.toMatchObject({
      code: "forbidden",
      message: "Tu banco rechazó el pago",
    });
    expect((await read()).used).toBe(100);
  });
  test("sin registro de uso no se compra", async () => {
    const { repo } = store();
    await repo.remove("usage");
    await expect(localUsage(repo, now).send(buy)).rejects.toMatchObject({
      code: "forbidden",
    });
  });
  test("un comando de despacho rechazado conserva el mensaje de la regla", async () => {
    const { repo } = store();
    await expect(
      localFirm(repo).run({ type: "area", name: "" }),
    ).rejects.toMatchObject({ code: "forbidden" });
  });
});

describe("adaptadores HTTP de comandos", () => {
  const answer = (response: Response | Error) => {
    const calls: [string, RequestInit][] = [];
    const request = (async (url: string, init: RequestInit) => {
      calls.push([url, init]);
      if (response instanceof Error) throw response;
      return response;
    }) as unknown as typeof fetch;
    return { calls, request };
  };
  const record = (id: "usage" | "firm") =>
    sample().items.find((d) => d.id === id)!;

  test("200: envían el comando y devuelven lo guardado", async () => {
    const u = answer(Response.json(record("usage")));
    await httpUsage("https://api.test", u.request).send(buy);
    expect(u.calls[0]![0]).toBe("https://api.test/v1/usage/commands");
    expect(u.calls[0]![1]).toMatchObject({
      method: "POST",
      body: JSON.stringify(buy),
    });
    const f = answer(Response.json(record("firm")));
    const command = { type: "area", name: "Fiscal" } as const;
    const data = await httpFirm("https://api.test", f.request).run(command);
    expect(f.calls[0]![0]).toBe("https://api.test/v1/firm/commands");
    expect(data.ownerId).toBe("ms");
  });
  test("4xx: llega el mensaje del servidor", async () => {
    const { request } = answer(
      Response.json(
        { code: "forbidden", message: "No.", requestId: "r" },
        { status: 403 },
      ),
    );
    await expect(
      httpUsage("https://api.test", request).send(buy),
    ).rejects.toMatchObject({ code: "forbidden", message: "No." });
  });
  test("sin red: unavailable", async () => {
    const { request } = answer(new TypeError("offline"));
    await expect(
      httpFirm("https://api.test", request).run({ type: "rename", name: "A" }),
    ).rejects.toMatchObject({ code: "unavailable" });
  });
});
