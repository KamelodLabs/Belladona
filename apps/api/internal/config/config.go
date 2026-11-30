package config

import (
	"fmt"
	"net"
	"os"
	"strconv"
	"strings"
	"unicode"
)

// DefaultAddr is the bind address used when BELLADONA_API_ADDR is unset.
const DefaultAddr = "127.0.0.1:8080"

const addrEnv = "BELLADONA_API_ADDR"

// Addr resolves the API bind address from the environment.
func Addr() (string, error) {
	addr := os.Getenv(addrEnv)
	if addr == "" {
		addr = DefaultAddr
	}
	if err := validateAddr(addr); err != nil {
		return "", fmt.Errorf("%s: %w", addrEnv, err)
	}
	return addr, nil
}

func validateAddr(addr string) error {
	if strings.ContainsFunc(addr, func(r rune) bool {
		return unicode.IsSpace(r) || unicode.IsControl(r)
	}) {
		return fmt.Errorf("address %q contains whitespace or control characters", addr)
	}
	_, port, err := net.SplitHostPort(addr)
	if err != nil {
		return fmt.Errorf("address %q: %w", addr, err)
	}
	n, err := strconv.ParseUint(port, 10, 16)
	if err != nil {
		return fmt.Errorf("address %q: port %q must be a number from 1 to 65535", addr, port)
	}
	if n == 0 {
		return fmt.Errorf("address %q: port must be between 1 and 65535", addr)
	}
	return nil
}
