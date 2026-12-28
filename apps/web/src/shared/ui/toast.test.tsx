import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { Toast, ToastCard, toastDuration } from "./toast";
import { Tooltip } from "./tooltip";

const html = renderToStaticMarkup;

test("a toast stays at least ten seconds and is a status", () => {
  expect(toastDuration).toBeGreaterThanOrEqual(10_000);
  const out = html(<Toast text="Versión 4 guardada." onClose={() => {}} />);
  expect(out).toContain('role="status"');
  expect(out).toContain('aria-label="Cerrar aviso"');
});

test("an empty toast renders nothing", () => {
  expect(html(<Toast text="" onClose={() => {}} />)).toBe("");
});

test("the action keeps its own name", () => {
  const out = html(
    <ToastCard
      tone="error"
      action={{ label: "Reintentar", run: () => {} }}
      onClose={() => {}}
    >
      No se pudo enviar.
    </ToastCard>,
  );
  expect(out).toContain("Reintentar");
  expect(out).toContain("lucide-circle-x");
});

test("a tooltip describes its control", () => {
  const out = html(
    <Tooltip text="Copiar cita">
      {(props) => <button type="button" {...props} />}
    </Tooltip>,
  );
  const id = out.match(/aria-describedby="([^"]+)"/)?.[1];
  expect(out).toContain(`id="${id}"`);
  expect(out).toContain('role="tooltip"');
});
