# Web architecture

The web app (`apps/web`) is Galeeuz, a legal workspace in Mexican Spanish built on the Next.js App Router.

## Run it locally

From the repository root, with the Node and pnpm versions in `package.json`:

```sh
pnpm install --frozen-lockfile
pnpm --filter @belladona/web dev
```

Open `http://127.0.0.1:3000`. Data is sample data kept in the browser (localStorage and IndexedDB).

| Variable                             | Effect                                                                                                                                              |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_GALEEUZ_DEMO=1`         | Required for the demo sign-in codes (`123456`, and `482913` on a request link). `next dev` sets it by default; a build has it only when you set it. |
| `NEXT_PUBLIC_GALEEUZ_API`            | API origin. Switches the repository and agent turns to HTTP and turns demo codes off. See [contracts](../apps/web/src/contracts/README.md).         |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Optional. Without it the card fields are inert placeholders.                                                                                        |
| `GALEEUZ_AGENT_ORIGIN`               | HTTPS agent gateway used by `/api/agent/*`.                                                                                                         |

## Routes

`src/app/page.tsx` and the catch-all `src/app/[...route]/page.tsx` render one client app. Its route switch is in `features/overview/overview.tsx`; old addresses are redirected by `features/overview/routes.ts`.

| Address                                                          | Screen                                                            |
| ---------------------------------------------------------------- | ----------------------------------------------------------------- |
| `/`, `/assistant`, `/assistant/<id>`, `/assistant/all`           | Agent conversations                                               |
| `/cases`, `/cases?view=clients`, `/cases/<id>/…`                 | Matters and clients                                               |
| `/library`, `/library/<folder>`, `/read/<id>`                    | Documents and reader                                              |
| `/studio/<id>`                                                   | Editor (read-only on a phone)                                     |
| `/compare/<left>/<right>`                                        | Version and document comparison                                   |
| `/reviews/<id>`, `/reviews/new`                                  | Table review                                                      |
| `/calendar`                                                      | Agenda                                                            |
| `/firm/…`                                                        | Firm: playbooks, templates, scheduled work, team, audit, settings |
| `/p/<id>`                                                        | Client portal                                                     |
| `/login`, `/verify`, `/signup`, `/invite/<token>`, `/onboarding` | Access                                                            |
| `/lab`                                                           | Primitive gallery (`page.dev.tsx`, `next dev` only)               |

Other server routes: `src/app/api/agent/[operation]/route.ts` (same-origin proxy to the agent gateway) and `not-found.tsx`.

## Code layout

| Path                                                 | Contents                                                                |
| ---------------------------------------------------- | ----------------------------------------------------------------------- |
| `src/app/`                                           | Routes, layout, metadata, CSS import order                              |
| `src/features/<name>/`                               | UI, state and tests of one product area                                 |
| `src/shared/ui/`                                     | UI primitives, including the overlay close rules (`layers.ts`)          |
| `src/contracts/`                                     | Typed wire contract, fixtures and validators; the backend specification |
| `design-system/kamelod/`, `design-system/belladona/` | Tokens and CSS ([design authority](design-system/DESIGN.md))            |

| Feature        | Owns                                              |
| -------------- | ------------------------------------------------- |
| `verification` | Citation checks and human review                  |
| `matters`      | Matter list, detail and creation                  |
| `agent`        | Composer, conversation thread, confirmation rules |
| `documents`    | Library, preview, reader, upload, trash           |
| `table-review` | Review grid across documents                      |
| `editor`       | Tracked changes, versions, fields, export         |
| `compare`      | Comparison screen                                 |
| `agenda`       | Deadlines and tasks                               |
| `firm`         | Firm settings, team, roles, playbooks, audit      |
| `portal`       | What a client sees from a request link            |
| `requests`     | Building and following up client requests         |
| `access`       | Sign-in, signup, invitations, onboarding          |
| `usage`        | Plan, usage limits and paid resets                |
| `lab`          | The `/lab` gallery                                |

`features/overview` is a legacy folder being removed. It still holds the app shell, route switch, store, repository and sample seed (`sample.ts`). Do not add new product areas to it.

## Imports

- `src/app` imports a feature only through its public `index.ts` (`@/features/<name>`). ESLint enforces this.
- Do not use the `@/features` alias inside `features` or `shared`; ESLint rejects it. Existing cross-feature imports are relative.
- Put code in `shared` when it has a second real consumer.

## Tests

Tests sit beside the source as `*.test.ts(x)` and run with Vitest. Server rendering with `renderToStaticMarkup` is the usual pattern.

```sh
pnpm --filter @belladona/web test
pnpm --filter @belladona/web lint
pnpm --filter @belladona/web check-types
pnpm --filter @belladona/web build
```

Browser tests live in `apps/web/e2e` (Playwright, with axe checks):

```sh
NEXT_PUBLIC_GALEEUZ_DEMO=1 pnpm --filter @belladona/web build
pnpm --filter @belladona/web test:e2e
```

They serve the build on port 3840 and a dev server on 3841, and reuse servers already listening there. Set `CHROMIUM_PATH` or install Playwright's Chromium.

`NEXT_DIST_DIR=.next-check` sends the build elsewhere so a check does not overwrite a running server's output. Call the web package directly: Turborepo does not pass the variable through.

## Product rules

The server must repeat these checks; the client only decides what to draw.

- **Two-layer verification.** The machine writes its checks; only a member sets the human state. A citation cannot be marked verified without a readable source, or over a failed check without a note (`features/verification/rules.ts`).
- **A person confirms.** Agent actions go through confirmation cards. A blocking warning stops anything that would leave, and a confirmation runs once (`features/agent/rules.ts`).
- **`Externo` is restricted.** An external person never confirms an outbound action, approves, publishes or buys (`features/agent/rules.ts`, `features/firm/model.ts`).
- **Change provenance.** A tracked change is attributed by `by` (member id) or `origin` (`agent`, `counterparty`), never by the displayed name (`features/editor/tracked.ts`).
- **A `Lector` reads and asks.** Their questions and answers are kept; anything the agent would save, change or send is refused (`saveConversation` in `features/overview/store.ts`).
- **No model talk.** The UI names no model, provider, tokens or credits. `features/agent/thread.test.tsx` checks the agent's demo turns; review covers other screens.

Keep the skip link and `<main id="main-content">` so keyboard users can bypass navigation.
