package httpapi_test

import (
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"belladona.local/api/internal/httpapi"
)

func TestHealthRouting(t *testing.T) {
	server := httptest.NewServer(httpapi.NewRouter())
	t.Cleanup(server.Close)
	client := server.Client()
	client.Timeout = 3 * time.Second

	tests := []struct {
		name, method, path string
		status             int
		contentType, allow string
	}{
		{"GET health returns JSON", http.MethodGet, "/health", http.StatusOK, "application/json", ""},
		{"HEAD health has no body", http.MethodHead, "/health", http.StatusOK, "application/json", ""},
		{"POST health is rejected", http.MethodPost, "/health", http.StatusMethodNotAllowed, "", "GET, HEAD"},
		{"unregistered path is not found", http.MethodGet, "/missing", http.StatusNotFound, "", ""},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			req, err := http.NewRequest(tt.method, server.URL+tt.path, nil)
			if err != nil {
				t.Fatal(err)
			}
			res, err := client.Do(req)
			if err != nil {
				t.Fatal(err)
			}
			defer res.Body.Close()

			if res.StatusCode != tt.status {
				t.Fatalf("status = %d, want %d", res.StatusCode, tt.status)
			}
			if got := res.Header.Get("Allow"); got != tt.allow {
				t.Errorf("Allow = %q, want %q", got, tt.allow)
			}
			if got := res.Header.Get("Content-Type"); tt.contentType != "" && got != tt.contentType {
				t.Errorf("Content-Type = %q, want %q", got, tt.contentType)
			}
			body, err := io.ReadAll(res.Body)
			if err != nil {
				t.Fatal(err)
			}
			if tt.method == http.MethodHead && len(body) != 0 {
				t.Errorf("HEAD returned a body: %q", body)
			}
			if tt.method == http.MethodGet && tt.status == http.StatusOK {
				var health struct{ Status string }
				if err := json.Unmarshal(body, &health); err != nil || health.Status != "ok" {
					t.Errorf("expected healthy JSON, got %q (decode error: %v)", body, err)
				}
			}
		})
	}
}
