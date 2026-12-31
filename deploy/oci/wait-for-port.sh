#!/usr/bin/env bash
# wait-for-port.sh HOST PORT [TIMEOUT_SECONDS]
# Used as ExecStartPre so the bot starts after Lavalink is listening.
# Never fails: the bot's Lavalink client reconnects on its own if it is still down.
host="$1"
port="$2"
timeout="${3:-60}"

for ((i = 0; i < timeout; i++)); do
    if (exec 3<>"/dev/tcp/$host/$port") 2>/dev/null; then
        exit 0
    fi
    sleep 1
done

echo "$host:$port not reachable after ${timeout}s, starting anyway" >&2
exit 0
