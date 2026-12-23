import { describe, expect, test } from "vitest";
import { legacy, redirect } from "./routes";

const moved: [string, string][] = [
  ["/clients", "/cases?view=clients"],
  ["/clients/cli0", "/cases?view=clients&client=cli0"],
  ["/cases/exp0/chats", "/cases/exp0/work"],
  ["/cases/exp0/reviews", "/cases/exp0/work"],
  ["/cases/exp0/tasks", "/cases/exp0/agenda"],
  ["/cases/exp0/shared", "/cases/exp0/summary?share=1"],
  ["/studio", "/library"],
  ["/studio/exp0?x=1", "/studio/exp0?x=1"],
  ["/reviews", "/cases"],
  ["/reviews/new/exp0", "/reviews/new?matter=exp0"],
  ["/compare", "/compare"],
  ["/guides", "/firm/playbooks"],
  ["/guides/g1", "/firm/playbooks/g1"],
  ["/templates", "/firm/templates"],
  ["/templates/t1", "/firm/templates/t1"],
  ["/forms", "/firm/templates?view=forms"],
  ["/forms/f1", "/firm/templates/f1?view=forms"],
  ["/flows", "/firm/scheduled"],
  ["/flows/w1", "/firm/scheduled/w1"],
  ["/tools", "/firm/templates"],
  ["/tools/x", "/firm/templates"],
  ["/history", "/assistant/all"],
  ["/firm", "/firm/playbooks"],
  ["/settings", "/firm/settings/profile"],
  ["/settings/account", "/firm/settings/profile"],
  ["/settings/firm", "/firm/settings/firm"],
  ["/settings/security", "/firm/settings/security"],
  ["/settings/data", "/firm/settings/data"],
  ["/settings/team", "/firm/team"],
  ["/settings/activity", "/firm/audit"],
];

test.each(moved)("%s redirects to %s", (from, to) => {
  expect(redirect(from)).toBe(to);
  // A destination is final: it never redirects again.
  expect(redirect(to)).toBe(to);
});

describe("the screen behind each new address", () => {
  test.each([
    ["/", "assistant"],
    ["/assistant/all", "history"],
    ["/cases?view=clients", "clients"],
    ["/cases?view=clients&client=cli0", "clients/cli0"],
    ["/reviews/new?matter=exp0", "reviews/new/exp0"],
    ["/firm/playbooks", "guides"],
    ["/firm/playbooks/g1", "guides/g1"],
    ["/firm/templates", "templates"],
    ["/firm/templates?view=forms", "forms"],
    ["/firm/scheduled", "flows"],
    ["/firm/team", "settings/team"],
    ["/firm/settings/profile", "settings/account"],
    ["/firm/settings/data", "settings/data"],
    ["/firm/audit", "settings/activity"],
    ["/cases/exp0/work", "cases/exp0/work"],
  ])("%s renders %s", (url, screen) => {
    expect(legacy(url)).toBe("/" + screen);
  });
});
