import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import {
  Avatar,
  AvatarGroup,
  CounterTile,
  DocumentStatus,
  initials,
  StatusChip,
} from "./marks";

const html = renderToStaticMarkup;

test("a status chip says its state in words and is a button only if it can change", () => {
  expect(html(<StatusChip status="verified" />)).toContain("Verificada");
  expect(html(<StatusChip status="verified" />)).toMatch(/^<span/);
  expect(html(<StatusChip status="review" onClick={() => {}} />)).toMatch(
    /^<button/,
  );
});

test("the short text of a table cell keeps the full accessible name", () => {
  const out = html(<DocumentStatus status="shared" short />);
  expect(out).toContain("Con cliente");
  expect(out).toContain("Compartido con cliente");
});

test("avatars show initials and more than three become +N", () => {
  expect(initials("Mariana Solís Vega")).toBe("MS");
  expect(html(<Avatar name="Mariana Solís" />)).toContain(
    'aria-label="Mariana Solís"',
  );
  const group = html(
    <AvatarGroup names={["A B", "C D", "E F", "G H", "I J"]} />,
  );
  expect(group).toContain("+2");
  expect(group.match(/class="ui-avatar"/g)).toHaveLength(4);
});

test("a counter tile is a toggle named by count and state", () => {
  const out = html(
    <CounterTile count={7} status="review" pressed onClick={() => {}} />,
  );
  expect(out).toContain('aria-pressed="true"');
  expect(out).toContain('aria-label="7 por revisar"');
});
