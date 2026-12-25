# Galeeuz wire contract

This folder is the specification the Go backend implements. It is plain TypeScript with no framework imports, so it can be read as a schema and copied into any client.

The web app already runs on it. `LocalRepository` (`features/overview/repository.ts`) stores these exact shapes in the browser. `features/overview/http-repository.ts` implements the same `Repository` port over the endpoints below and replaces it when `NEXT_PUBLIC_GALEEUZ_API` (the API origin) is set. In that mode agent turns also run over SSE (`remoteTurn` in `features/overview/sse.ts`). `features/overview/config.ts` is the only place that reads the variable. The UI does not change.

| File              | Contains                                                                    |
| ----------------- | --------------------------------------------------------------------------- |
| `entities.ts`     | The 16 entity types, discriminated by `kind`, and their value types         |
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
- `kind` values are stable wire names: `case` (Matter), `client`, `doc` (Document), `folder`, `chat`, `task`, `tool`, `template`, `form`, `guide`, `flow`, `review`, `share`, `delivery`, `member`, `event`.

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

A `prefs` mutation in a batch is the same merge as `PATCH /v1/preferences`. Reset restores the sample workspace and exists only in demo environments.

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

One turn is one question and everything the agent does to answer it. The server delivers it as Server-Sent Events.

| Method | Path                                       | Request                                    | Response               |
| ------ | ------------------------------------------ | ------------------------------------------ | ---------------------- |
| `POST` | `/v1/chats/{chatId}/turns`                 | `{ "question": string, "ids"?: string[] }` | `{ "turnId": string }` |
| `GET`  | `/v1/chats/{chatId}/turns/{turnId}/events` | `?from=<seq>`                              | `text/event-stream`    |
| `POST` | `/v1/chats/{chatId}/turns/{turnId}/stop`   |                                            | `204`                  |
| `POST` | `/v1/chats/{chatId}/turns/{turnId}/input`  | `{ "inputId": string, "value": string }`   | `204`                  |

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
- `ask_input` pauses the turn. The stream emits `turn_done` with `reason: "awaiting_input"`, and the answer to `…/input` starts the continuation as a new turn.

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

When the turn completes, the server stores the exchange as a `Message` in the chat. The stream is the live view and the chat entity is the record.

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

- `POST /v1/auth/code` answers the same for any address, so it never tells whether an account exists. A new code replaces the earlier one. Codes are six digits and live 10 minutes. `purpose: "signup"` carries `signup`; `purpose: "invite"` follows `…/accept`, which has already emailed the first code, and is used to resend it.
- `POST /v1/auth/verify` answers `200` for `wrong` and `expired`. `ok` sets the session cookie and, for `signup`, creates the firm with its verified domain, or, for `invite`, accepts the invitation.
- `provider` is `google` or `microsoft`. The server accepts only a path of the app's origin in `next`.
- An invitation that is not `pending` carries its `state` and nothing else.
- **A `401` from any endpoint outside `/v1/portal` ends the session in the web app**, which loads `/login?next=<path>`. It never does so from the access pages or the portal.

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
