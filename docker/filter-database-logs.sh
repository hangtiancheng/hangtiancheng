#!/usr/bin/env bash

set -eu
database=$1
shift

case "$database" in
    mongo)
        # The official entrypoint uses a separate mongod during initialization.
        # Preserve its shell errors on stderr, and filter JSON on stdout.
        exec /usr/local/bin/docker-entrypoint.sh "$@" > >(
            awk '/^\{[[:space:]]*"t":[[:space:]]*\{[^}]*\},[[:space:]]*"s":[[:space:]]*"[WEF]"/ {
                print
                fflush()
            }'
        )
        ;;
    mysql)
        exec /usr/local/bin/docker-entrypoint.sh "$@" > >(
            awk '/\[(Warning|ERROR|Error|Fatal)\]|(^|[[:space:]])(error|ERROR|warning|Warning):/ {
                print
                fflush()
            }'
        ) 2>&1
        ;;
    postgres)
        exec /usr/local/bin/docker-entrypoint.sh "$@" > >(
            awk '
                /(^|[[:space:]])(WARNING|ERROR|FATAL|PANIC):|^[[:alnum:]_\/-]+: (warning|error|fatal):/ {
                    keep = 1
                    print
                    fflush()
                    next
                }
                keep && /(^|[[:space:]])(DETAIL|HINT|CONTEXT|STATEMENT):/ {
                    print
                    fflush()
                    next
                }
                { keep = 0 }
            '
        ) 2>&1
        ;;
    *)
        printf 'error: unknown database log format: %s\n' "$database" >&2
        exit 1
        ;;
esac
