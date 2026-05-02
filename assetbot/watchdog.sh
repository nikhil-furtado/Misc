#!/bin/bash
# Watchdog: keeps AssetBot alive, restarts hourly health-check, fresh restart at 9 AM IST.

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
BOT_SCRIPT="assetbot_host.py"
LOG="$SCRIPT_DIR/watchdog.log"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S IST')] $*" | tee -a "$LOG"; }

is_running() { pgrep -f "$BOT_SCRIPT" >/dev/null 2>&1; }

start_bot() {
    cd "$SCRIPT_DIR"
    nohup python3 "$BOT_SCRIPT" >>"$SCRIPT_DIR/assetbot.log" 2>&1 &
    log "Started AssetBot (PID $!)"
}

stop_bot() {
    pkill -f "$BOT_SCRIPT" 2>/dev/null
    sleep 3
    log "Stopped AssetBot"
}

log "Watchdog started (PID $$)"

LAST_RESTART_DAY=""

while true; do
    NOW_HOUR=$(TZ='Asia/Kolkata' date +%H)
    NOW_MIN=$(TZ='Asia/Kolkata' date +%M)
    TODAY=$(TZ='Asia/Kolkata' date +%Y-%m-%d)

    # Fresh restart every morning at 09:00 IST (once per day)
    if [ "$NOW_HOUR" = "09" ] && [ "$NOW_MIN" = "00" ] && [ "$TODAY" != "$LAST_RESTART_DAY" ]; then
        log "Scheduled 9 AM IST restart"
        stop_bot
        sleep 5
        start_bot
        LAST_RESTART_DAY="$TODAY"
        sleep 70   # skip to next minute so we don't restart twice
        continue
    fi

    # Health check
    if ! is_running; then
        log "AssetBot not running — restarting"
        start_bot
    fi

    sleep 3600
done
