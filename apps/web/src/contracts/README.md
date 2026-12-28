# Galeeuz wire contract

This folder is the specification the Go backend implements. It is plain TypeScript with no framework imports, so it can be read as a schema and copied into any client.

The web app already runs on it. `LocalRepository` (`features/overview/repository.ts`) stores these exact shapes in the browser. `features/overview/http-repository.ts` implements the same `Repository` port over the endpoints below and replaces it when `NEXT_PUBLIC_GALEEUZ_API` (the API origin) is set. In that mode agent turns also run over SSE (`remoteTurn` in `features/overview/sse.ts`). `features/overview/config.ts` is the only place that reads the variable. The UI does not change.

| File              | Contains                                                                    |
| ----------------- | --------------------------------------------------------------------------- |
| `entities.ts`     | The 23 entity types, discriminated by `kind`, and their value types         |
| `api.ts`          | `Page`, `ListQuery`, `ApiError`, `Mutation`, and the `Repository` port      |
| `agent.ts`        | `AgentEvent`, the event stream of one agent turn                            |
| `verification.ts` | `Citation`, its `MachineChecks` and the `HumanState` only a person writes   |
| `validate.ts`     | Runtime guards (`isEntity`, `isPage`, `isApiError`, `isAgentEvent`)         |
| `fixtures/`       | Example payloads. `contracts.test.ts` validates each one against the guards |

The guards' field tables are checked against the types by the compiler (`satisfies`). A field added to a type and not to its table fails `check-types`.

## Conventions

- JSON over HTTPS under `/v1`. Every request is sent with `credentials: "include"`, so the session cookie must be allowed by CORS (`Access-Control-Allow-Credentials: true` and an explicit origin). Field names are the ones in `entities.ts`, unchanged.
- Every entity has `id`, `kind`, `name`, `at`, and optionally `trash` and `permissions`.
- `at` is the time of the last write in epoch milliseconds. The server assigns it on every write. It is also the version used for optimistic concurrency.
- `trash: true` is a soft delete. `DELETE` removes the record for good.
- `permissions` (`canEdit`, `canDelete`, `accessRole`) is computed by the server for the caller. Clients never send it. The local adapter omits it and the UI falls back to the simulated role.
- Ids are opaque strings. Clients may generate UUIDs for new entities so that optimistic rows keep their id.
- `kind` values are stable wire names: `case` (Matter), `client`, `doc` (Document), `folder`, `chat`, `task`, `tool`, `template`, `form`, `guide`, `flow`, `review`, `share`, `delivery`, `member`, `firm`, `usage`, `inbox`, `agenda`, `note`, `job`, `compared`, `event`.

### Errors

Every non-2xx response has an `ApiError` body.

```json
{
  "code": "conflict",
  "message": "El documento cambió.",
  "requestId": "req_01JGZ3M8Q2"
}
```

| `code`         | HTTP | Meaning                                             |
| -------------- | ---- | --------------------------------------------------- |
| `invalid`      | 400  | The body or a parameter does not match the contract |
| `unauthorized` | 401  | No valid session                                    |
| `forbidden`    | 403  | The caller lacks permission                         |
| `not_found`    | 404  | The entity does not exist or is not visible         |
| `conflict`     | 409  | `expectedAt` is stale, or the id already exists     |
| `too_large`    | 413  | The body or file exceeds a limit                    |
| `unavailable`  | 503  | Temporary failure. The same request may be retried  |
| `internal`     | 500  | Anything else                                       |

`message` is written for the user in es-MX. The client keeps unsaved changes and offers a retry on `unavailable`. On any other code it discards the optimistic change and reloads.

### Pagination

List endpoints return `Page<T>`: `{ "items": [...], "nextCursor": "..." }`. The cursor is opaque. Pass it back as `?cursor=`. `nextCursor: null` marks the last page. `limit` defaults to 100 and is capped at 500. Items are ordered by `at`, newest first. Entities written by one batch share an `at` and keep the reverse order of their mutations, so the last `put` comes first.

### Optimistic concurrency

A write that depends on what the client saw carries the `at` it saw. `PATCH` and `DELETE` take it in `If-Match`. A batch takes it per mutation as `expectedAt`. A mismatch returns `conflict` and changes nothing.

The client adopts the `at` returned by `POST /v1/batch` as the next `expectedAt`, so the response must carry the stored entities in the order of the `put`s. A record written twice in one batch carries `expectedAt` only on its first mutation.

## Endpoints

### Entities

| Method   | Path                | Request                                        | Response       |
| -------- | ------------------- | ---------------------------------------------- | -------------- |
| `GET`    | `/v1/entities`      | `?kind=&matter=&parent=&trash=&cursor=&limit=` | `Page<Entity>` |
| `POST`   | `/v1/entities`      | `Entity`                                       | `Entity`       |
| `GET`    | `/v1/entities/{id}` |                                                | `Entity`       |
| `PATCH`  | `/v1/entities/{id}` | Partial entity, `If-Match: <at>`               | `Entity`       |
| `DELETE` | `/v1/entities/{id}` | Optional `If-Match: <at>`                      | `204`          |
| `POST`   | `/v1/batch`         | `{ "mutations": Mutation[] }`                  | `Entity[]`     |

Every filter is optional. `trash=true` returns only trashed entities, `trash=false` only live ones, and omitting it returns both.

`POST /v1/batch` applies every mutation in order inside one transaction, or none of them. It returns the stored entity of each `put`, in order. The UI saves through this endpoint, because one user action often writes several records, for example a new matter, its client, and their audit events.

One collection serves all kinds, so the client needs one adapter and filters by `kind`. Typed aliases such as `/v1/documents` are optional.

### Preferences and workspace

| Method  | Path                  | Request       | Response      |
| ------- | --------------------- | ------------- | ------------- |
| `GET`   | `/v1/preferences`     |               | `Preferences` |
| `PATCH` | `/v1/preferences`     | `Preferences` | `Preferences` |
| `POST`  | `/v1/workspace/reset` |               | `204`         |

A `prefs` mutation in a batch is the same merge as `PATCH /v1/preferences`. The server writes `agendaFeed`, the current calendar token, and refuses it and `name`, `email`, `role`, `external`, `guest` and `memberId` from a client: the web app takes identity from `GET /v1/auth/session`, which it reads after the preferences. Reset restores the sample workspace and exists only in demo environments.

### Files

`Document.file` and `Delivery.file` hold the id of an original binary.

| Method   | Path             | Request     | Response |
| -------- | ---------------- | ----------- | -------- |
| `PUT`    | `/v1/files/{id}` | Binary body | `204`    |
| `GET`    | `/v1/files/{id}` |             | Binary   |
| `DELETE` | `/v1/files/{id}` |             | `204`    |

### Commands

A command is an action the server decides: it checks the caller, applies the rules, writes the audit entry and stores the result. The client never writes `firm` or `usage` itself, sends nothing optimistically, and reads the workspace again after the answer. The server must refuse `firm` and `usage` records in `POST`, `PATCH`, `DELETE` and `/v1/batch`.

| Method | Path                 | Request        | Response                 |
| ------ | -------------------- | -------------- | ------------------------ |
| `POST` | `/v1/firm/commands`  | `FirmCommand`  | `Entity` of kind `firm`  |
| `POST` | `/v1/usage/commands` | `UsageCommand` | `Entity` of kind `usage` |

Errors are `ApiError`. `forbidden` (403): the caller may not, or a rule or the bank refused; `message` is shown as it is (`Tu banco rechazó el pago`) and nothing changed. `conflict` (409): the record changed. `unavailable` (503) or no answer: the outcome is unknown and the client may send the same command again.

- `area-rename` also renames the classification of the matters that carry it, in the same transaction.
- `buy-reset` is idempotent on `key`: a second request with the same key charges nothing and returns the stored record. With `runId`, that paused run resumes; no other run does.
- `plan` upwards applies now with its proration; downwards waits for the period to end (`change`).
- `request` and `withdraw` charge nothing. Every other usage command needs the owner or a billing administrator; `Externo` sends none.
- The `usage` record has the id `usage` and is read through `/v1/entities`, projected for the caller: nothing for outsiders. No record, or an invalid one, shows no usage and offers no purchase.

### Agent turns

One turn is one question and everything the agent does to answer it. The server delivers it as Server-Sent Events. The chat is a `chat` record the client created first (`POST /v1/batch`): its `matter`, `parent` and `ids` are the scope of the turn.

| Method | Path                                       | Request                                    | Response               |
| ------ | ------------------------------------------ | ------------------------------------------ | ---------------------- |
| `POST` | `/v1/chats/{chatId}/turns`                 | `{ "question": string, "ids"?: string[] }` | `{ "turnId": string }` |
| `GET`  | `/v1/chats/{chatId}/turns/{turnId}/events` | `?from=<seq>`                              | `text/event-stream`    |
| `POST` | `/v1/chats/{chatId}/turns/{turnId}/stop`   |                                            | `204`                  |

Each SSE frame carries one `AgentEvent`:

```text
id: 12
event: cited
data: {"seq":12,"turnId":"turn0","type":"cited","citation":{"id":"c1","number":1,"source":{"type":"document","docId":"doc0","version":1767261600000},"quote":"…","language":"es","location":"located","checks":{…},"human":{"state":"unverified"}}}
```

- `seq` starts at 1 and increases by one. It is the SSE `id`.
- **Resume.** The server keeps the events of a turn. `?from=<seq>` replays every event with that `seq` or a later one and then continues live. A client that reconnects asks for the last `seq` it rendered plus one. `Last-Event-ID` is honoured the same way. Replaying is idempotent because the client drops any `seq` it already has.
- **Stop.** `POST …/stop` ends the turn. The stream then emits `turn_done` with `reason: "stopped"`. Text already streamed stays in the chat.
- A turn always starts with `turn_start` and ends with `turn_done`. `error` is followed by `turn_done` with `reason: "error"`.
- `ask_input` pauses the turn. The stream emits `turn_done` with `reason: "awaiting_input"`; the choice or the text the person answers with is the question of the next turn of that chat.

| Event           | Payload                                                           | UI                                  |
| --------------- | ----------------------------------------------------------------- | ----------------------------------- |
| `turn_start`    | `chatId`, `question`                                              | Opens the turn                      |
| `step_start`    | `stepId`, `kind` (`search`, `read`, `tool`, `reasoning`), `label` | Adds a running step to the timeline |
| `step_done`     | `stepId`, `ok`, `detail?`                                         | Closes the step                     |
| `content_delta` | `text`                                                            | Appends to the answer               |
| `cited`         | `citation` (`Citation`)                                           | Citation chip and its checks        |
| `unsourced`     | `from`, `to`                                                      | The chip `Sin fuente`               |
| `edit_proposal` | `proposalId`, `docId`, `before`, `after`, `rationale`             | Card the user accepts or rejects    |
| `ask_input`     | `inputId`, `prompt`, `choices?`                                   | Question to the user                |
| `error`         | `error` (`ApiError`)                                              | Error with retry                    |
| `turn_done`     | `reason`                                                          | Closes the turn                     |

The server writes `checks` and nothing else about verification. `human` is written by a person, through an ordinary entity write; an event whose `human.state` is not `unverified` is invalid. `verbatim` passes only when the server found `quote` word for word in the cited version.

An accepted `edit_proposal` is applied by the client as an ordinary `PATCH` of the document with `If-Match`, so a document that changed in the meantime is never overwritten.

Before `turn_done` the server stores the exchange as a `Message` in the chat, with its citations, proposals and, when it waits on a confirmation, `events`; a stopped turn keeps the streamed text with `stopped: true`. The client does not write the exchange: it reads the chat again. The stream is the live view and the chat entity is the record.

### Decisions, links, runs and records

Same errors as above. `invalid` (400) for a body that does not match.

| Method   | Path                                             | Request                                                  | Response                                  | Port                                  |
| -------- | ------------------------------------------------ | -------------------------------------------------------- | ----------------------------------------- | ------------------------------------- |
| `POST`   | `/v1/confirmations/commands`                     | `ConfirmationCommand`                                    | `ConfirmationResult`                      | `features/agent/port.ts`              |
| `POST`   | `/v1/shares/{id}/revoke`                         |                                                          | `Entity` of kind `share`                  | `features/requests/port.ts`           |
| `POST`   | `/v1/shares/{id}/extend`                         |                                                          | `Entity` of kind `share`                  | `features/requests/port.ts`           |
| `POST`   | `/v1/shares/{id}/deliveries/{deliveryId}/accept` |                                                          | `Entity` of kind `share`                  | `features/requests/port.ts`           |
| `POST`   | `/v1/shares/{id}/deliveries/{deliveryId}/return` |                                                          | `Entity` of kind `share`                  | `features/requests/port.ts`           |
| `POST`   | `/v1/conflict-checks`                            | `ConflictQuery`                                          | `ConflictCheck`                           | `features/matters/port.ts`            |
| `POST`   | `/v1/inbox/{noticeId}/archive`                   |                                                          | `204`                                     | `features/overview/inbox-port.ts`     |
| `POST`   | `/v1/reviews/sample-run`                         | `{ "documentIds": string[], "columns": ReviewColumn[] }` | `{ "cells": { docId, columnId, run }[] }` | `features/table-review/port.ts`       |
| `POST`   | `/v1/reviews/{id}/run`                           | `{ "cells": { docId, columnId }[] }`                     | `{ "state": ReviewState }`                | `features/table-review/port.ts`       |
| `GET`    | `/v1/reviews/{id}/run`                           |                                                          | `{ "state": ReviewState }`                | `features/table-review/port.ts`       |
| `DELETE` | `/v1/reviews/{id}/run`                           |                                                          | `204`                                     | `features/table-review/port.ts`       |
| `POST`   | `/v1/agent/jobs/{id}/run`                        |                                                          | `204`                                     | `features/overview/scheduler-port.ts` |
| `PATCH`  | `/v1/agent/jobs/{id}`                            | `{ "paused": boolean }`                                  | `204`                                     | `features/overview/scheduler-port.ts` |
| `DELETE` | `/v1/agent/jobs/{id}`                            |                                                          | `204`                                     | `features/overview/scheduler-port.ts` |
| `POST`   | `/v1/calendar/subscription`                      |                                                          | `{ "token": string }`                     | `features/agenda/port.ts`             |
| `DELETE` | `/v1/calendar/subscription`                      |                                                          | `204`                                     | `features/agenda/port.ts`             |

`ReviewState` is `TableReview.state`. Cells arrive on the `review` entity while the run goes on. A sample run (`Probar con 3`) happens before the review exists: at most three documents, answers only, nothing stored.

The job `{id}` is the id of a `job` record of the caller. Pausing keeps it paused until a person resumes it; resuming computes the next run (`next`) on the server, and is refused with `conflict` while the job's matter or documents are gone. Creating and editing a job are writes of the `job` record. The firm's own scheduled tasks use `POST /v1/firm/commands` (`job`, `run-job`, `new-job`).

### Records

`inbox` and `agenda` are one entity each, with an `id` equal to the kind, read through `/v1/entities` and created by the server. A `note` or a `job` is one entity per thing, owned by `member` and, when it belongs to a matter, carrying `matter`. A `compared` record holds the changes one member marked as reviewed in one comparison: `id` is `compare:{leftId}:{version}:{rightId}:{version}:{memberId}`, `name` is the same without the member, `changes` are change ids. It is written through `/v1/entities` and `/v1/batch`. Types: `resources.ts` and `entities.ts`.

## Design sources

The shape follows patterns proven in open legal products such as [mike](https://github.com/open-legal-products/mike) (MIT): resource-style REST with a streamed chat endpoint, citations stored with the message, documents with versions, and tabular reviews as their own resource. No code was copied.

## Access

Types in `auth.ts`. The web app reaches these through the `Auth` port (`features/access/auth.ts`; HTTP adapter `http-auth.ts`). The session is a cookie the server sets; no token reaches the page.

| Method   | Path                             | Request                           | Response                            | Errors                                                               |
| -------- | -------------------------------- | --------------------------------- | ----------------------------------- | -------------------------------------------------------------------- |
| `POST`   | `/v1/auth/code`                  | `SendCode`                        | `204`                               | `invalid`, `forbidden` (rate limit)                                  |
| `POST`   | `/v1/auth/verify`                | `VerifyCode`                      | `{ "result": CodeResult }`          | `invalid`, `forbidden` (attempts exhausted)                          |
| `GET`    | `/v1/auth/session`               |                                   | `Session`                           | `unauthorized`                                                       |
| `DELETE` | `/v1/auth/session`               |                                   | `204`                               | `unauthorized` (treated as signed out)                               |
| `GET`    | `/v1/auth/providers/{provider}`  | `?next=<path>`                    | `302` to the provider, then to next | `not_found`                                                          |
| `POST`   | `/v1/auth/session/workspace`     | `{ "id": string }`                | `204`                               | `unauthorized`, `forbidden`                                          |
| `GET`    | `/v1/workspaces`                 |                                   | `Workspaces`                        | `unauthorized`                                                       |
| `GET`    | `/v1/invitations/{token}`        |                                   | `InvitationLink`                    | `not_found` (unknown link)                                           |
| `POST`   | `/v1/invitations/{token}/accept` | `{ "name": string }`              | `204`                               | `not_found` (no longer open), `forbidden` (other account), `invalid` |
| `POST`   | `/v1/invitations`                | `{ "invitations": TeamInvite[] }` | `204`                               | `unauthorized`, `forbidden`, `invalid`                               |
| `GET`    | `/v1/signup/offer`               |                                   | `SignupOffer`                       | `unauthorized`                                                       |

| `GET` | `/v1/auth/sessions` | | `{ "items": ActiveSession[] }` | `unauthorized` |
| `DELETE` | `/v1/auth/sessions/{id}` | | `204` | `unauthorized`, `not_found` |
| `DELETE` | `/v1/auth/sessions` | | `204` | `unauthorized` |
| `GET` | `/v1/auth/second-factor` | | `{ "enabled": bool, "since"? }` | `unauthorized` |
| `POST` | `/v1/auth/second-factor` | | `{ "url": string }` | `unauthorized`, `forbidden` |
| `DELETE` | `/v1/auth/second-factor` | | `204` | `unauthorized`, `forbidden` |

- `GET /v1/auth/sessions` lists only the caller's sessions, the asking one first with `current: true`. `DELETE /v1/auth/sessions` closes all the others and keeps that one.
- `POST /v1/auth/second-factor` answers the `https` address of the server's enrollment page. Disabling needs a recent sign-in; the server decides.
- `POST /v1/auth/code` answers the same for any address, so it never tells whether an account exists. A new code replaces the earlier one. Codes are six digits and live 10 minutes. `purpose: "signup"` carries `signup`; `purpose: "invite"` follows `…/accept`, which has already emailed the first code, and is used to resend it.
- `POST /v1/auth/verify` answers `200` for `wrong` and `expired`. `ok` sets the session cookie and, for `signup`, creates the firm with its verified domain, or, for `invite`, accepts the invitation.
- `provider` is `google` or `microsoft`. The server accepts only a path of the app's origin in `next`.
- An invitation that is not `pending` carries its `state` and nothing else.
- **A `401` from any endpoint outside `/v1/portal` ends the session in the web app**, which loads `/login?next=<path>`. It never does so from the access pages or the portal.

## Requests to Galeeuz, holidays and text recognition

| Method | Path                              | Request         | Response                        | Port                                  |
| ------ | --------------------------------- | --------------- | ------------------------------- | ------------------------------------- |
| `POST` | `/v1/vendor-requests`             | `VendorRequest` | `204`                           | `features/firm/vendor.ts`             |
| `GET`  | `/v1/jurisdictions/{id}/holidays` | `?year=`        | `{ "items": { date, name }[] }` | `features/firm/port.ts`               |
| `POST` | `/v1/documents/{id}/recognize`    |                 | `204`                           | `features/overview/recognize-port.ts` |

- A vendor request is sent only after the person confirms it; the server records who asked and for which firm. `Lector`, `Externo` and guests send none.
- Recognition stores the text on the document (and announces it with `changed`) before it answers. `invalid` when the file has nothing to recognize.

## Portal

Types in `portal.ts`. A guest has no account: these are the only endpoints the page of a request link calls (port `features/portal/api.ts`; HTTP adapter `http.ts`). `{token}` is the secret of the link. After `verify`, the server sets a guest cookie bound to that one link.

| Method   | Path                                       | Request                             | Response           | Errors                                             |
| -------- | ------------------------------------------ | ----------------------------------- | ------------------ | -------------------------------------------------- |
| `GET`    | `/v1/portal/{token}`                       |                                     | `PortalGate`       | (an unknown link answers `{ "state": "invalid" }`) |
| `POST`   | `/v1/portal/{token}/code`                  |                                     | `204`              | `not_found`, `forbidden` (rate limit)              |
| `POST`   | `/v1/portal/{token}/verify`                | `{ "code": string }`                | `PortalCodeResult` | `not_found`                                        |
| `GET`    | `/v1/portal/{token}/request`               |                                     | `PortalView`       | `unauthorized`, `not_found`                        |
| `PUT`    | `/v1/portal/{token}/items/{itemId}/answer` | `{ "value": string }`               | `204`              | `unauthorized`, `not_found`, `conflict`, `invalid` |
| `POST`   | `/v1/portal/{token}/items/{itemId}/files`  | `multipart/form-data`, field `file` | `204`              | the above and `too_large`                          |
| `DELETE` | `/v1/portal/{token}/files/{fileId}`        |                                     | `204`              | `unauthorized`, `not_found`, `conflict`            |
| `POST`   | `/v1/portal/{token}/submit`                |                                     | `204`              | `unauthorized`, `not_found`, `conflict`            |
| `DELETE` | `/v1/portal/{token}/session`               |                                     | `204`              |                                                    |

- `not_found` means the link is not open any more (revoked, expired or never sent). `conflict` means the item or the request no longer takes the change.
- Reading the link sends no mail; the code screen asks for a code with `…/code`, which does nothing while a code is still live. Five wrong codes lock the link for 15 minutes; while locked no code is compared.
- `PortalView` is an allowlist built field by field: no drafts, internal notes, other requests, token or address. `delivered[].text` is present only when the share allows download.
- A draft answer stays the guest's until `submit`, which marks drafts `Por revisar`, retires what a correction replaced and records `submitted`.
- Files: PDF, DOCX, JPG or PNG, at most 20,000,000 bytes and 10 per item. The server checks type by content and cleans the name. A taken-back file must be one uploaded after the last `submit`.
- The first verified opening sets `openedAt` and writes an audit event.

## Push and refresh

| Method | Path         | Request | Response            | Errors         |
| ------ | ------------ | ------- | ------------------- | -------------- |
| `GET`  | `/v1/events` |         | `text/event-stream` | `unauthorized` |

One stream per open tab, authorized by the session cookie, for everything the caller can see. It announces ids only, so it carries no data to authorize:

```text
event: changed
data: {"ids":["doc0","inbox"]}
```

- Send `changed` after any write by someone other than a request of this tab is stored: other members, portal deliveries, review runs, scheduled runs, notices. Echoing the caller's own writes is harmless.
- The client reads each id again with `GET /v1/entities/{id}`; `not_found` or `forbidden` removes it from the screen. A `changed` without a readable `ids` array makes it read the whole workspace, which is also how to announce changed preferences.
- Send a comment line (`: ping`) often enough to keep proxies from closing the stream.
- When the stream drops, the client reconnects after 1, 2, 4… seconds, at most 30. Until then it reads the workspace when the window gets focus, and once more when the stream is back. No `Last-Event-ID` is needed.
- A running table review is also polled with `GET /v1/reviews/{id}/run` every 3 seconds.
- The portal has no stream: a guest page changes after its own writes and on the next load.

## Backend checklist

Every rule is enforced by the server. The named frontend function is the reference implementation; it decides only what to draw.

### Endpoints by port

| Port             | Endpoints                                                                                                                                                                                                                        |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repository       | `/v1/entities`, `/v1/entities/{id}`, `/v1/batch`, `/v1/preferences`, `/v1/workspace/reset`, `/v1/files/{id}`, `/v1/events`                                                                                                       |
| Access           | `/v1/auth/code`, `verify`, `session`, `session/workspace`, `providers/{provider}`, `/v1/workspaces`, `/v1/invitations`, `/v1/invitations/{token}`, `…/accept`, `/v1/signup/offer`, `/v1/auth/sessions`, `/v1/auth/second-factor` |
| Portal           | `/v1/portal/{token}` and `/code`, `/verify`, `/request`, `/items/{itemId}/answer`, `/items/{itemId}/files`, `/files/{fileId}`, `/submit`, `/session`                                                                             |
| Firm, usage      | `/v1/firm/commands`, `/v1/usage/commands`, `/v1/jurisdictions/{id}/holidays`, `/v1/vendor-requests`                                                                                                                              |
| Confirmations    | `/v1/confirmations/commands`                                                                                                                                                                                                     |
| Links, conflicts | `/v1/shares/{id}/revoke`, `/extend`, `/deliveries/{deliveryId}/accept` and `/return`, `/v1/conflict-checks`                                                                                                                      |
| Inbox            | `/v1/inbox/{noticeId}/archive`                                                                                                                                                                                                   |
| Reviews, jobs    | `/v1/reviews/sample-run`, `/v1/reviews/{id}/run`, `/v1/agent/jobs/{id}`, `…/run`                                                                                                                                                 |
| Recognition      | `/v1/documents/{id}/recognize`                                                                                                                                                                                                   |
| Calendar         | `/v1/calendar/subscription`                                                                                                                                                                                                      |
| Agent turns      | `/v1/chats/{chatId}/turns`, `…/events`, `…/stop`                                                                                                                                                                                 |

### Permissions and outsiders

- `Lector` writes nothing but the `chat` of their own questions (asking is reading) and archiving their own notices: no memory notes, jobs, documents or decisions. Only members with authority run firm and usage commands (`run`, `authority`, `actorOf`, `canBuy` in `features/firm/model.ts`). There is one `Propietario`.
- An `Externo` or guest gets only the allowlist of records and fields (`visible`, `seesInternal` in `features/overview/model.ts`), confirms nothing outbound, approves, publishes and buys nothing (`canAct` in `features/agent/rules.ts`).
- Matter access and ethical walls apply to every read and write of records with `matter`, including `note` and `job`.

### Per-member data

- `note` and `job`: return, write and remove them only for their `member`; refuse a `member` other than the caller's. Another member's notes never enter an agent turn or a scheduled run (`jobs`, `notes` in `features/overview/agent-records.ts`).
- `compared`: return and write it only for its `member`, refuse a `member` other than the caller's, and refuse writes from `Lector` and outsiders.
- `inbox`: the server writes `notices` and no client writes the record. `archived` is kept per member and returned as `{ [callerMemberId]: ids }`; archiving takes only the notice id, is idempotent and hides it from the caller alone.
- `agenda`: refuse writes from `Lector` and outsiders, and never create it from a client write.

### Actions

- **Confirmations.** A person decides; the stored card is what runs, and a command only corrects the name, date and owner of its deadlines. A blocking warning stops whatever would leave (`isBlocked`), a card runs once, only the originating run resumes (`resumeRun`), only the named approver approves or rejects, and clients cannot change a card's state through entity writes. Reference: `localConfirmations`.
- **Verification states.** The machine writes `checks`, only a person writes `human`; no verified state without a readable source, or over a failed check without a note (`features/verification/rules.ts`).
- **Links.** Revoking is final: a revoked link never opens or becomes active again, whatever an entity write says. Extending adds 30 days to the later of today and the expiry, only to an active or completed request. Returning a document needs a delivery of that request that has not expired, marks it `Corregir` and reopens the request. All three need the permission to send and write their audit entry. Reference: `mayChange`, `canSend` in `features/requests/model.ts`, `localLinks`, `linkState` in `features/portal/model.ts`.
- **Deliveries.** Accepting a flagged delivery (`Aceptar así`) is the command `…/accept`: it needs the permission to send and a delivery of that request, marks it `Aceptado` and writes the audit entry. Refuse that status from entity writes.
- **Sign-in codes.** Six digits, 10 minutes, one use, the same answer for any address, rate limited (`checkCode` in `features/access/model.ts`). Portal codes lock after five wrong tries for 15 minutes (`tryCode` in `features/portal/model.ts`).
- **Uploads.** Type by content, size and count limits, cleaned name (`checkUpload`).
- **Conflict check.** Run it again when the matter is created, over matters the caller cannot see; a waiver needs a reason and covers only the matches shown (`checkConflict`, `canCreate` in `features/matters/model.ts`).
- **Usage limits and `Restablecimiento`.** Enforce the weekly limit and member ceilings before any run; a paid reset is idempotent on `key`, resumes only its `runId`, and nothing resumes by itself (`pauseReason`, `buyReset`, `changePlan` in `features/usage/model.ts`, `pausedRuns` in `features/agent/model.ts`).
- **Scheduled work.** Run due `job`s with their member's permissions and notes; a job whose matter or documents are gone pauses (`missingScope`, `advance` in `features/overview/engine.ts`). `manual: true` on a job runs it now, as `…/run` does. A paused job never resumes by itself.
- **Table review runs.** A sample run reads only documents the caller can read, at most three, and counts against the usage limits. Leave locked and hand-edited cells alone; never claim support was checked (`features/table-review/run.ts`).
- **Calendar feed.** The token is a secret: issuing replaces it, revoking stops the feed, and the feed holds only that member's matters.

### Client-only by design

Nothing here is business data, and the server has no part in it:

- Text a guest has typed in the portal and not sent stays in `localStorage`, so it is not lost (`features/portal/form.tsx`).
- Theme (`localStorage`), the question being written and its chosen sources, editor scroll position and the tab name (`sessionStorage`), and the queue of writes made without connection (`localStorage`, `features/overview/outbox.ts`).
- The agent proxy routes of the web server itself (`/api/agent/*`) are not part of this contract; in HTTP mode the web app never calls them: turns go to `/v1/chats/…`.
