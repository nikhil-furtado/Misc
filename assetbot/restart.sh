#!/bin/bash
# Manual restart script for AssetBot.

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
BOT_SCRIPT="assetbot_host.py"

echo "Stopping AssetBot..."
pkill -f "$BOT_SCRIPT" 2>/dev/null
sleep 2

echo "Starting AssetBot..."
cd "$SCRIPT_DIR"
nohup python3 "$BOT_SCRIPT" >>"$SCRIPT_DIR/assetbot.log" 2>&1 &
echo "AssetBot started (PID $!)"
