/**
 * The route map. `redirect` moves an old address to its new one; `legacy`
 * names the screen that serves a new address until its unit rebuilds it.
 */
const base = "http://app";

function parse(url: string) {
  const { pathname, search, hash, searchParams } = new URL(url, base);
  return {
    parts: pathname.split("/").filter(Boolean),
    pathname,
    search,
    hash,
    query: searchParams,
  };
}

export function redirect(url: string): string {
  const { parts, pathname, search, hash } = parse(url);
  const [page, id, tab, extra] = parts;
  if (extra && page !== "cases") return url;
  const rest = id ? "/" + id : "";
  switch (page) {
    case "clients":
      return "/cases?view=clients" + (id ? "&client=" + id : "");
    case "cases":
      if (extra) return url;
      if (tab === "chats" || tab === "reviews") return `/cases/${id}/work`;
      if (tab === "tasks") return `/cases/${id}/agenda`;
      if (tab === "shared") return `/cases/${id}/summary?share=1`;
      return url;
    case "studio":
      return id ? url : "/library";
    // ponytail: the review list, the compare first run and the tools have no
    // new home yet. Unit 8, 9 and 11 add their redirects with the replacement.
    case "reviews":
      // ponytail: a guide or a tool travels as `matter` too; unit 8 rebuilds
      // the new-review screen with its own parameters.
      return id === "new" && tab ? "/reviews/new?matter=" + tab : url;
    case "guides":
      return "/firm/playbooks" + rest;
    case "templates":
      return "/firm/templates" + rest;
    case "forms":
      return "/firm/templates" + rest + "?view=forms";
    case "flows":
      return "/firm/scheduled" + rest;
    case "history":
      return "/assistant/all";
    case "firm":
      return id ? url : "/firm/playbooks";
    case "settings":
      if (id === "team") return "/firm/team";
      if (id === "activity") return "/firm/audit";
      return (
        "/firm/settings/" + (!id || id === "account" ? "profile" : id) + search
      );
    default:
      return pathname + search + hash;
  }
}

const firm: Record<string, string> = {
  playbooks: "guides",
  templates: "templates",
  scheduled: "flows",
};

export function legacy(url: string): string {
  const { parts, pathname, query } = parse(url);
  const [page, id, tab, extra] = parts;
  if (!page) return "/assistant";
  if (page === "assistant" && id === "all" && !tab) return "/history";
  if (page === "cases" && !id && query.get("view") === "clients") {
    const client = query.get("client");
    return "/clients" + (client ? "/" + client : "");
  }
  if (page === "reviews" && id === "new" && !tab) {
    const matter = query.get("matter");
    return "/reviews/new" + (matter ? "/" + matter : "");
  }
  if (page !== "firm") return pathname;
  const tail = (tab ? "/" + tab : "") + (extra ? "/" + extra : "");
  if (id === "team") return "/settings/team" + tail;
  if (id === "audit") return "/settings/activity" + tail;
  if (id === "settings" && tab)
    return (
      "/settings/" +
      (tab === "profile" ? "account" : tab) +
      (extra ? "/" + extra : "")
    );
  const screen =
    id === "templates" && query.get("view") === "forms" ? "forms" : firm[id!];
  return screen ? "/" + screen + tail : pathname;
}
