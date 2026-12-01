# Belladona documentation

Start with the [project quick start](../README.md#quick-start) to run the apps. Use this index to find the runbook for your next step.

| If you need to…                                           | Open                                                      |
| --------------------------------------------------------- | --------------------------------------------------------- |
| Find a local command, check docs, or prepare a handoff    | [Command index](scripts.md)                               |
| Follow the web route, feature, and test conventions       | [Web architecture](web.md)                                |
| Follow the API package, lifecycle, and test conventions   | [API architecture](api.md)                                |
| Run both services from parallel checkouts                 | [Isolated development](worktree-dev.md)                   |
| Bootstrap branches or promote and back-sync reviewed work | [Branching and promotion](branching.md)                   |
| Declare or verify the bytes tested in staging             | [Staging artifact runbook](release-candidate.md)          |
| Understand what Belladona adopted from Rose               | [Rose audit](rose-audit.md)                               |
| Set or review the product design authority                | [Design authority](design-system/DESIGN.md)               |
| Track product identity readiness                          | [Identity checklist](design-system/identity-checklist.md) |
| Check the pinned KDL source and license                   | [Design provenance](design-system/PROVENANCE.md)          |

[Root AGENTS.md](../AGENTS.md) is the canonical contributor and coding-tool guide. Link to it instead of copying instructions into a tool-specific directory. `CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`, and `.cursor/rules/agents.mdc` are thin pointers, and `pnpm docs:check` enforces that.
