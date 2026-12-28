import { renderToStaticMarkup } from "react-dom/server";
import { Plus } from "lucide-react";
import { expect, test } from "vitest";
import { Button, IconButton, KeyHint } from "./button";

const html = renderToStaticMarkup;

test("Button is a non-submitting button unless told otherwise", () => {
  expect(html(<Button>Ok</Button>)).toContain('type="button"');
  expect(html(<Button type="submit">Ok</Button>)).toContain('type="submit"');
});

test("a loading button keeps its name, says it is busy and cannot be disabled away", () => {
  const out = html(<Button loading>Confirmar</Button>);
  expect(out).toContain('aria-busy="true"');
  expect(out).toContain("Confirmar");
  expect(out).not.toContain("disabled");
});

test("loading takes the place of the icon", () => {
  const out = html(
    <Button loading icon={Plus}>
      Confirmar
    </Button>,
  );
  expect(out).not.toContain("lucide-plus");
  expect(out).toContain("lucide-loader-circle");
});

test("IconButton is named by its label and KeyHint is a kbd", () => {
  expect(html(<IconButton label="Más" icon={Plus} />)).toContain(
    'aria-label="Más"',
  );
  expect(html(<KeyHint>Ctrl K</KeyHint>)).toMatch(/^<kbd[^>]*>Ctrl K<\/kbd>$/);
});
