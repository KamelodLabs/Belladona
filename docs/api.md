# API architecture

The API is a standard-library Go HTTP service. `cmd/server` is the composition root; it wires configuration and lifecycle and contains no handlers.

## Packages

- `internal/config` resolves the bind address from `BELLADONA_API_ADDR`. The default is `127.0.0.1:8080`. The value must be `host:port`; an empty host such as `:8080` is allowed. A port of `0` requests an OS-assigned ephemeral port, and the server logs the resulting address.
- `internal/httpapi` owns transport: route registration and HTTP behavior. `NewRouter` returns the `http.Handler` used by the server.
- Handlers stay in `internal/<domain>` as those packages appear. The starter has no domain package yet, so the health handler lives in `internal/httpapi`.

## HTTP lifecycle

`cmd/server` binds before serving; a bind failure logs the error and exits 1. The server sets a 5s read-header timeout, 10s read timeout, 15s write timeout, and 60s idle timeout. `SIGINT` or `SIGTERM` starts a 5s graceful shutdown; a shutdown failure exits 1. Handlers should respect the request context and stay fast.

## Add an endpoint

1. Write the handler in the owning `internal` package.
2. Register method and path in `httpapi.NewRouter`, for example `mux.HandleFunc("GET /items", items)`.
3. Add a routing test through `httptest.NewServer(httpapi.NewRouter())` covering method handling.

## Run and test

```sh
cd apps/api; go test -race ./...
go vet ./...
gofmt -l .
```

`gofmt -l .` must print nothing. `go test -race ./...` requires CGO and a C toolchain; CI runs it on Ubuntu. From the repository root, run the API with `pnpm dev --filter @belladona/api`. Set `BELLADONA_API_ADDR` to override the bind address.
