package config

import (
	"os"
	"strings"
	"testing"
)

func TestAddr(t *testing.T) {
	tests := []struct {
		name    string
		value   string
		set     bool
		want    string
		wantErr bool
	}{
		{name: "default when unset", set: false, want: DefaultAddr},
		{name: "default when empty", set: true, value: "", want: DefaultAddr},
		{name: "loopback host and port", set: true, value: "127.0.0.1:9090", want: "127.0.0.1:9090"},
		{name: "hostname and port", set: true, value: "localhost:3000", want: "localhost:3000"},
		{name: "empty host", set: true, value: ":8080", want: ":8080"},
		{name: "IPv6 host", set: true, value: "[::1]:8080", want: "[::1]:8080"},
		{name: "missing port", set: true, value: "127.0.0.1", wantErr: true},
		{name: "empty port", set: true, value: "127.0.0.1:", wantErr: true},
		{name: "non-numeric port", set: true, value: "127.0.0.1:http", wantErr: true},
		{name: "negative port", set: true, value: "127.0.0.1:-1", wantErr: true},
		{name: "zero port", set: true, value: "127.0.0.1:0", want: "127.0.0.1:0"},
		{name: "port above range", set: true, value: "127.0.0.1:65536", wantErr: true},
		{name: "too many colons", set: true, value: "127.0.0.1:8080:extra", wantErr: true},
		{name: "leading space", set: true, value: " 127.0.0.1:8080", wantErr: true},
		{name: "trailing newline", set: true, value: "127.0.0.1:8080\n", wantErr: true},
		{name: "control character", set: true, value: "127.0.0.1:8080\x01", wantErr: true},
		{name: "garbage", set: true, value: "garbage", wantErr: true},
		{name: "URL instead of address", set: true, value: "http://127.0.0.1:8080", wantErr: true},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			setAddrEnv(t, tt.value, tt.set)

			got, err := Addr()
			if tt.wantErr {
				if err == nil {
					t.Fatalf("Addr() = %q, want error", got)
				}
				if !strings.Contains(err.Error(), addrEnv) {
					t.Fatalf("error %q does not name %s", err, addrEnv)
				}
				if got != "" {
					t.Errorf("Addr() = %q on error, want empty string", got)
				}
				return
			}
			if err != nil {
				t.Fatalf("Addr() error = %v", err)
			}
			if got != tt.want {
				t.Errorf("Addr() = %q, want %q", got, tt.want)
			}
		})
	}
}

func setAddrEnv(t *testing.T, value string, set bool) {
	t.Helper()
	if set {
		t.Setenv(addrEnv, value)
		return
	}
	old, ok := os.LookupEnv(addrEnv)
	if err := os.Unsetenv(addrEnv); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if ok {
			_ = os.Setenv(addrEnv, old)
			return
		}
		_ = os.Unsetenv(addrEnv)
	})
}
