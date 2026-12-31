#!/usr/bin/env bash
# Applies an update on the OCI instance. Runs as root.
#
#   deploy.sh code       new code in incoming/, uploaded by the workflow of this repository
#   deploy.sh settings   new settings in private.new/, uploaded by the workflow of the settings repository
#   deploy.sh restart    restart with what is already in place
#
# Only one update runs at a time, later ones wait. The running bot is not touched
# until the settings have been accepted by the code they will be used with.
# Settings that keep the bot from starting are rolled back.
#
# The log of this script can be public, so it never contains the log of the bot.
# "settings" is the exception, it is only used from a private repository.
set -euo pipefail

APP_DIR=/opt/z-bot
APP_USER=zbot
LOCK_FILE=/run/lock/z-bot-deploy.lock
READY_FILE=/run/z-bot/ready
UNIT_SRC="$APP_DIR/deploy/oci/systemd"

fail() {
    echo "ERROR: $*" >&2
    exit 1
}

mode="${1:-}"
case "$mode" in
    code | settings | restart) ;;
    *) fail "usage: deploy.sh code|settings|restart" ;;
esac
[ "$(id -u)" -eq 0 ] || fail "deploy.sh must run as root"

if [ "${Z_BOT_LOCKED:-}" != 1 ]; then
    # -o: the lock must not be inherited by anything that keeps running afterwards
    exec env Z_BOT_LOCKED=1 flock -o -w 900 "$LOCK_FILE" bash "$0" "$@"
fi

cd "$APP_DIR"

as_app_user() {
    runuser -u "$APP_USER" -- env HOME="$(getent passwd "$APP_USER" | cut -d: -f6)" "$@"
}

# check_settings BUILT_DIR SETTINGS_DIR
check_settings() {
    as_app_user BOT_CONFIG="$APP_DIR/$2/bot.json" node --env-file="$2/.env" -e '
        try {
            require(process.argv[1] + "/core/env").getEnv();
            require(process.argv[1] + "/core/config");
        } catch (error) {
            console.error(error.message);
            process.exit(1);
        }' "$APP_DIR/$1"
}

fingerprint() {
    find "$@" -type f -print0 | sort -z | xargs -0 sha256sum | sha256sum | cut -d' ' -f1
}
is_changed() {
    local name="$1"
    shift
    [ "$(cat "$STATE_DIR/$name" 2>/dev/null)" != "$(fingerprint "$@")" ]
}
mark_done() {
    local name="$1"
    shift
    fingerprint "$@" > "$STATE_DIR/$name"
}

# The bot creates READY_FILE after logging in to Discord, systemd removes it when the bot stops
wait_until_ready() {
    local state
    for _ in $(seq 1 200); do
        [ -e "$READY_FILE" ] && break
        state="$(systemctl show -p SubState --value z-bot)"
        case "$state" in
            auto-restart* | failed) return 1 ;;
        esac
        sleep 1
    done
    sleep 10
    [ -e "$READY_FILE" ] && systemctl is-active --quiet z-bot && systemctl is-active --quiet z-bot-lavalink
}

restart() {
    [ -f private/.env ] && [ -f private/bot.json ] || fail "private/.env or private/bot.json is missing"

    STATE_DIR="$(getent passwd "$APP_USER" | cut -d: -f6)/deploy-state"
    install -d -m 0755 "$STATE_DIR"

    # Lavalink gets only its own secrets, not the bot token or database credentials
    (umask 077 && grep -E '^(LAVALINK_PASSWORD|YOUTUBE_REFRESH_TOKEN)=' private/.env | tr -d '\r' > lavalink.env)
    grep -q '^LAVALINK_PASSWORD=.' lavalink.env || fail "LAVALINK_PASSWORD is missing in .env"

    chown -R "$APP_USER:$APP_USER" "$APP_DIR"
    chmod -R u=rwX,go= private

    local deps_inputs=(package.json package-lock.json)
    if [ ! -d node_modules ] || is_changed deps "${deps_inputs[@]}"; then
        echo "==> install packages"
        as_app_user npm ci --omit=dev --no-audit --no-fund
        mark_done deps "${deps_inputs[@]}"
    fi

    echo "==> Lavalink files"
    as_app_user node lavalink/download.mjs

    local src dst units_changed=0
    for src in "$UNIT_SRC"/*.service; do
        dst="/etc/systemd/system/$(basename "$src")"
        if ! cmp -s "$src" "$dst"; then
            install -m 0644 "$src" "$dst"
            units_changed=1
        fi
    done
    if [ "$units_changed" -eq 1 ]; then
        systemctl daemon-reload
    fi
    systemctl enable z-bot-lavalink.service z-bot.service >/dev/null 2>&1

    # A Lavalink restart interrupts the music, so it is skipped when nothing changed
    local lavalink_inputs=(lavalink lavalink.env "$UNIT_SRC/z-bot-lavalink.service")
    if is_changed lavalink "${lavalink_inputs[@]}" || ! systemctl is-active --quiet z-bot-lavalink; then
        echo "==> restart z-bot-lavalink"
        systemctl restart z-bot-lavalink
        mark_done lavalink "${lavalink_inputs[@]}"
    fi

    echo "==> restart z-bot"
    systemctl stop z-bot
    systemctl start --no-block z-bot
    wait_until_ready || fail "z-bot did not start. Details on the server: journalctl -u z-bot -n 80"
    echo "==> z-bot is online"
}

deploy_code() {
    if ! command -v node >/dev/null || ! command -v java >/dev/null || ! id "$APP_USER" >/dev/null 2>&1; then
        echo "==> provision host"
        bash incoming/deploy/oci/bootstrap.sh
    fi

    [ -f private/.env ] && [ -f private/bot.json ] || fail "there are no settings yet, deploy the settings repository first"
    chown -R "$APP_USER:$APP_USER" private

    # The packages are not installed yet on the first deployment
    if [ -d node_modules ]; then
        check_settings incoming/built private ||
            fail "the new code does not accept the current settings, update the settings repository first. The running bot was not changed."
    fi

    # The excluded files are downloaded on the server
    rsync -a --delete --exclude=/lavalink/Lavalink.jar --exclude=/lavalink/plugins \
        incoming/built incoming/package.json incoming/package-lock.json \
        incoming/config incoming/lavalink incoming/res incoming/deploy ./
    restart
}

deploy_settings() {
    [ -f private.new/.env ] && [ -f private.new/bot.json ] || fail "private.new/.env or private.new/bot.json is missing"

    if [ ! -d built ] || [ ! -d node_modules ]; then
        rm -rf private
        mv private.new private
        echo "==> settings saved, the code is not deployed yet"
        return
    fi

    chown -R "$APP_USER:$APP_USER" private.new
    chmod -R u=rwX,go= private.new
    check_settings built private.new || fail "the settings are invalid. The running bot was not changed."

    if [ -d private ] && diff -rq private private.new >/dev/null && [ -e "$READY_FILE" ]; then
        rm -rf private.new
        echo "==> settings unchanged"
        return
    fi

    rm -rf private.previous
    if [ -d private ]; then
        mv private private.previous
    fi
    mv private.new private

    # A separate process, because "set -e" has no effect inside a condition
    if bash "$0" restart; then
        rm -rf private.previous
        return
    fi

    journalctl -u z-bot -n 40 --no-pager >&2 || true
    [ -d private.previous ] || fail "the bot does not start with these settings and there are no previous ones"

    echo "==> restore the previous settings"
    rm -rf private
    mv private.previous private
    bash "$0" restart || fail "the bot does not start with the previous settings either"
    fail "the bot did not start with the new settings, the previous ones are back in use"
}

case "$mode" in
    code) deploy_code ;;
    settings) deploy_settings ;;
    restart) restart ;;
esac
