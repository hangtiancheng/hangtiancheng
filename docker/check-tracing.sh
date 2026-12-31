#!/bin/sh
set -eu
fail() {
  echo "Invalid or missing $1. Configure .env before starting tracing." >&2
  exit 1
}
for key in LANGFUSE_SALT LANGFUSE_NEXTAUTH_SECRET LANGFUSE_CLICKHOUSE_PASSWORD LANGFUSE_USER_PASSWORD LANGFUSE_USER_EMAIL LANGFUSE_PUBLIC_KEY LANGFUSE_SECRET_KEY; do
  value=$(printenv "$key" || true)
  case "$value" in ''|*replace-with-*) fail "$key";; esac
done
case "$LANGFUSE_ENCRYPTION_KEY" in *[!a-fA-F0-9]*) fail LANGFUSE_ENCRYPTION_KEY;; esac
[ "${#LANGFUSE_ENCRYPTION_KEY}" -eq 64 ] || fail LANGFUSE_ENCRYPTION_KEY
