package main

import (
	"context"
	"testing"
)

func TestRunReturnsCleanlyOnCancellation(t *testing.T) {
	ctx, cancel := context.WithCancel(context.Background())
	cancel()
	if err := run(ctx, "127.0.0.1:0"); err != nil {
		t.Fatalf("shutdown returned an error: %v", err)
	}
}
