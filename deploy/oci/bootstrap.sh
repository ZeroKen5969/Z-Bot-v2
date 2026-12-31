#!/usr/bin/env bash
# One-time provisioning of an OCI Ubuntu instance (arm64 or x86_64) for Z-Bot.
#
#   sudo bash deploy/oci/bootstrap.sh
#
# Installs Node.js + Java (for Lavalink), creates the service user and the app
# directory. Idempotent: deploy.sh re-runs it whenever something is missing.
set -euo pipefail

NODE_MAJOR="${NODE_MAJOR:-22}"
JAVA_PKG="${JAVA_PKG:-openjdk-17-jre-headless}"   # Lavalink 4.x needs Java 17+

APP_DIR=/opt/z-bot
APP_USER=zbot
APP_HOME=/var/lib/z-bot

if [ "$(id -u)" -ne 0 ]; then
    echo "bootstrap.sh must run as root" >&2
    exit 1
fi

export DEBIAN_FRONTEND=noninteractive
apt-get update
# fontconfig: skia-canvas links against libfontconfig at runtime
apt-get install -y --no-install-recommends ca-certificates curl gnupg rsync fontconfig "$JAVA_PKG"

current_node_major=""
if command -v node >/dev/null 2>&1; then
    current_node_major="$(node -p 'process.versions.node.split(".")[0]')"
fi
if [ "$current_node_major" != "$NODE_MAJOR" ]; then
    install -d -m 0755 /etc/apt/keyrings
    curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key \
        | gpg --dearmor --yes -o /etc/apt/keyrings/nodesource.gpg
    echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_${NODE_MAJOR}.x nodistro main" \
        > /etc/apt/sources.list.d/nodesource.list
    apt-get update
    apt-get install -y nodejs
fi

if ! id "$APP_USER" >/dev/null 2>&1; then
    useradd --system --create-home --home-dir "$APP_HOME" --shell /usr/sbin/nologin "$APP_USER"
fi
install -d -o "$APP_USER" -g "$APP_USER" -m 0755 "$APP_DIR"

echo
echo "node $(node -v), $(java -version 2>&1 | head -n 1)"
echo "App dir: $APP_DIR (owner $APP_USER)"
