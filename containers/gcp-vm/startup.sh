#!/bin/bash
# AHK API on one Google Cloud e2-micro VM (Debian 12).
#
# Runs as the VM's startup script: as root, on every boot. Safe to run again at any time;
# it is also installed as /usr/local/bin/ahk-up so you can re-run it over SSH:
#
#   sudo ahk-up                      # apply the current settings (recreates the containers)
#   sudo ahk-up --ref <commit-sha>   # run that AHK commit from now on (remembered across reboots)
#
# What it sets up:
#   - 2 GB swap (an e2-micro has 1 GB of memory)
#   - Docker
#   - ahk-api:   the same image and settings the RunPod pod uses; at start it downloads the AHK
#                source at AHK_SOURCE_REF and runs it (containers/api-redis/run-from-source.sh)
#   - ahk-caddy: HTTPS in front of the API with a free Let's Encrypt certificate for
#                <ip-with-dashes>.sslip.io (or your own domain), so the Vercel site can reach it
#                over https:// and wss://
#
# Settings, highest priority first: command line, /etc/ahk/settings.env, the VM's custom
# metadata (keys below), then the defaults here.
#   ahk-source-ref     AHK commit sha (or branch) to run              default: the AHK work branch
#   ahk-domain         public hostname for HTTPS                       default: <ip>.sslip.io
#   ahk-cors-origins   comma-separated web origins allowed to connect  default: the AHK sites
#   ahk-public-app-url the web app's address                           default: artisthousekaraoke
#   ahk-image          API image                                       default: see API_IMAGE
set -euo pipefail

SELF_BIN=/usr/local/bin/ahk-up
CONF_DIR=/etc/ahk
SETTINGS="$CONF_DIR/settings.env"
NETWORK=ahk

DEFAULT_API_IMAGE=lehuygiang28/vkara-api-redis:sha-b2494a1
DEFAULT_CADDY_IMAGE=caddy:2.10-alpine
DEFAULT_SOURCE_REF=claude/laughing-ramanujan-omxte9
DEFAULT_PUBLIC_APP_URL=https://artisthousekaraoke.vercel.app
DEFAULT_CORS_ORIGINS=https://artisthousekaraoke.vercel.app,https://ahk-alpha.vercel.app,https://ahk-jdmiamis-projects.vercel.app,https://ahkaraoke-app.vercel.app,https://ahk-git-claude-laughing-ramanujan-omxte9-jdmiamis-projects.vercel.app

log() { echo "[ahk-up] $*"; }

# --- settings -------------------------------------------------------------------------------

metadata() {
    curl -fsS --max-time 3 -H 'Metadata-Flavor: Google' \
        "http://metadata.google.internal/computeMetadata/v1/$1" 2>/dev/null || true
}

CLI_REF=""
while [ $# -gt 0 ]; do
    case "$1" in
        --ref)
            CLI_REF="${2:-}"
            shift 2
            ;;
        -h | --help)
            sed -n '2,30p' "$0"
            exit 0
            ;;
        *)
            echo "unknown option: $1" >&2
            exit 2
            ;;
    esac
done

mkdir -p "$CONF_DIR"
if [ -n "$CLI_REF" ]; then
    touch "$SETTINGS"
    grep -v '^AHK_SOURCE_REF=' "$SETTINGS" >"$SETTINGS.tmp" || true
    echo "AHK_SOURCE_REF=$CLI_REF" >>"$SETTINGS.tmp"
    mv "$SETTINGS.tmp" "$SETTINGS"
fi
if [ -f "$SETTINGS" ]; then
    # shellcheck disable=SC1090
    . "$SETTINGS"
fi

# setting VAR metadata-key default: environment / settings.env, else metadata, else default.
setting() {
    local var="$1" key="$2" fallback="$3" value
    value="${!var:-}"
    [ -n "$value" ] || value="$(metadata "instance/attributes/$key")"
    [ -n "$value" ] || value="$fallback"
    printf '%s' "$value"
}

API_IMAGE="$(setting AHK_IMAGE ahk-image "$DEFAULT_API_IMAGE")"
CADDY_IMAGE="$(setting AHK_CADDY_IMAGE ahk-caddy-image "$DEFAULT_CADDY_IMAGE")"
SOURCE_REF="$(setting AHK_SOURCE_REF ahk-source-ref "$DEFAULT_SOURCE_REF")"
PUBLIC_APP_URL="$(setting AHK_PUBLIC_APP_URL ahk-public-app-url "$DEFAULT_PUBLIC_APP_URL")"
CORS_ORIGINS="$(setting AHK_CORS_ORIGINS ahk-cors-origins "$DEFAULT_CORS_ORIGINS")"
DOMAIN="$(setting AHK_DOMAIN ahk-domain "")"
if [ -z "$DOMAIN" ]; then
    ip="$(metadata instance/network-interfaces/0/access-configs/0/external-ip)"
    if [ -z "$ip" ]; then
        echo "No ahk-domain set and no external IP found; give the VM an external IP or set ahk-domain." >&2
        exit 1
    fi
    DOMAIN="${ip//./-}.sslip.io"
fi

# --- machine --------------------------------------------------------------------------------

if [ "$(readlink -f "$0")" != "$SELF_BIN" ] && [ -f "$0" ]; then
    install -m 0755 "$0" "$SELF_BIN"
fi

SWAP_GB="$(setting AHK_SWAP_GB ahk-swap-gb 2)"
if [ "$SWAP_GB" != 0 ] && ! swapon --show=NAME --noheadings | grep -qx /swapfile; then
    if [ ! -f /swapfile ]; then
        log "creating ${SWAP_GB} GB swap"
        fallocate -l "${SWAP_GB}G" /swapfile
        chmod 600 /swapfile
        mkswap /swapfile >/dev/null
    fi
    if swapon /swapfile; then
        grep -q '^/swapfile ' /etc/fstab || echo '/swapfile none swap sw 0 0' >>/etc/fstab
    else
        log "could not turn on swap; continuing without it"
    fi
fi

if ! command -v docker >/dev/null 2>&1; then
    log "installing Docker"
    export DEBIAN_FRONTEND=noninteractive
    apt-get update -qq
    apt-get install -y -qq docker.io >/dev/null
fi
systemctl enable --now docker >/dev/null 2>&1 || true

# --- containers -----------------------------------------------------------------------------

docker network inspect "$NETWORK" >/dev/null 2>&1 || docker network create "$NETWORK" >/dev/null

cat >"$CONF_DIR/Caddyfile" <<CADDY
$DOMAIN {
	encode gzip
	reverse_proxy ahk-api:8000
}
CADDY

log "pulling images"
docker pull -q "$API_IMAGE" >/dev/null
docker pull -q "$CADDY_IMAGE" >/dev/null

log "starting the API (AHK source: $SOURCE_REF)"
docker rm -f ahk-api >/dev/null 2>&1 || true
# The single-quoted command runs inside the container, where AHK_SOURCE_REF is set.
docker run -d --name ahk-api --network "$NETWORK" --restart unless-stopped \
    --log-opt max-size=10m --log-opt max-file=3 \
    -e NODE_ENV=production \
    -e PORT=8000 \
    -e LOG_LEVEL=info \
    -e EMPTY_ROOM_TIMEOUT=3600 \
    -e AHK_SOURCE_REF="$SOURCE_REF" \
    -e PUBLIC_APP_URL="$PUBLIC_APP_URL" \
    -e CORS_ORIGINS="$CORS_ORIGINS" \
    --entrypoint /bin/sh "$API_IMAGE" -c \
    'wget -qO /tmp/ahk-boot.sh "https://raw.githubusercontent.com/jdmiami/AHK/${AHK_SOURCE_REF}/containers/api-redis/run-from-source.sh" && sh /tmp/ahk-boot.sh; exec /app/entrypoint.sh' \
    >/dev/null

log "starting HTTPS for $DOMAIN"
docker rm -f ahk-caddy >/dev/null 2>&1 || true
docker run -d --name ahk-caddy --network "$NETWORK" --restart unless-stopped \
    --log-opt max-size=10m --log-opt max-file=3 \
    -p 80:80 -p 443:443 -p 443:443/udp \
    -v "$CONF_DIR/Caddyfile:/etc/caddy/Caddyfile:ro" \
    -v ahk-caddy-data:/data -v ahk-caddy-config:/config \
    "$CADDY_IMAGE" >/dev/null

log "waiting for the API to answer"
for _ in $(seq 1 90); do
    if docker exec ahk-api wget -qO- -T 3 http://127.0.0.1:8000/health >/dev/null 2>&1; then
        log "API is up"
        log "  NEXT_PUBLIC_API_URL=https://$DOMAIN"
        log "  NEXT_PUBLIC_WS_URL=wss://$DOMAIN"
        log "  check: https://$DOMAIN/health"
        exit 0
    fi
    sleep 5
done
log "the API did not answer within 7.5 minutes; see: sudo docker logs ahk-api"
exit 1
