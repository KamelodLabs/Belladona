import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Banner, DialogFrame, SidePanel } from "./dialog";

const html = renderToStaticMarkup;

test("a banner is a status, never dismissible", () => {
  const out = html(
    <Banner tone="readonly" action={{ label: "Pedir acceso", run() {} }}>
      Solo lectura
    </Banner>,
  );
  expect(out).toContain('role="status"');
  expect(out).toContain("lucide-lock");
  expect(out).not.toContain("Cerrar");
});

test("dialog and side panel are named by their title", () => {
  const dialog = html(
    <DialogFrame title="Exportar" titleId="t" onClose={() => {}}>
      x
    </DialogFrame>,
  );
  expect(dialog).toContain('<h2 id="t"');
  expect(dialog).toContain('aria-label="Cerrar"');
  const panel = html(
    <SidePanel title="Versiones" onClose={() => {}}>
      x
    </SidePanel>,
  );
  expect(panel).toMatch(/<aside[^>]*aria-labelledby="([^"]+)".*id="\1"/);
});
