/** The routes of `Despacho`. What an outsider sees is this allowlist. */
import { Lock } from "lucide-react";
import { Banner } from "@/shared/ui";
import { NotFound } from "../overview/not-found";
import { useMedia } from "../overview/media";
import { Header } from "../overview/ui";
import { Audit } from "./audit";
import { PhoneFirm } from "./phone";
import { PlaybookList, PlaybookPage } from "./playbooks";
import { Settings } from "./settings";
import { Team } from "./team";
import { Scheduled, Templates } from "./work";
import { useFirm } from "./use-firm";
import { Tabs } from "./ui";

export function FirmScreen() {
  const firm = useFirm();
  const phone = useMedia("(max-width: 768px)");
  const [, , section = "playbooks", id, sub] = location.pathname.split("/");
  const profile = section === "settings" && (!id || id === "profile");
  if (firm.outsider && !profile) return <NotFound />;
  if (section === "audit" && !firm.admin) return <NotFound />;
  // Only addresses that name something real; extra segments are not ignored.
  const known: Record<string, { id: string }[] | undefined> = {
    templates: firm.data.templates,
    scheduled: firm.data.jobs,
    team: [],
    audit: [],
  };
  const list = known[section];
  if (list && (sub || (id && !list.some((x) => x.id === id))))
    return <NotFound />;
  if (section === "settings" && sub && id !== "jurisdictions")
    return <NotFound />;
  const panes = [
    "firm",
    "profile",
    "jurisdictions",
    "security",
    "plan",
    "usage",
  ];
  if (section === "settings" && id && !panes.includes(id)) return <NotFound />;
  if (phone && !(section === "settings" && id)) {
    // A phone only reads.
    return <PhoneFirm firm={firm} />;
  }
  const props = { firm, id, sub };
  const screens: Record<string, () => React.ReactNode> = {
    playbooks: () =>
      id ? <PlaybookPage {...props} id={id} /> : <PlaybookList {...props} />,
    templates: () => <Templates {...props} />,
    scheduled: () => <Scheduled {...props} />,
    team: () => <Team {...props} />,
    settings: () => <Settings {...props} />,
    audit: () => <Audit {...props} />,
  };
  const screen = screens[section];
  if (!screen) return <NotFound />;
  // The playbook page has its own two columns instead of the tabs.
  // While a command is in flight the controls wait for the server.
  const controls = (
    <fieldset
      disabled={firm.busy}
      aria-busy={firm.busy}
      style={{ display: "contents" }}
    >
      {screen()}
    </fieldset>
  );
  if (section === "playbooks" && id) return controls;
  return (
    <>
      {phone && (
        <Banner icon={Lock}>
          Para editar, abre Galeeuz en una computadora
        </Banner>
      )}
      {(section === "team" || (section === "settings" && !sub)) && (
        <Header title="Despacho" />
      )}
      <div className="fm">
        {!firm.outsider && !phone && (
          <Tabs at={section === "audit" ? "settings" : section} />
        )}
        {controls}
      </div>
    </>
  );
}
