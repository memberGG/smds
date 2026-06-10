#!/bin/bash
# ============================================================
#  Smart Monitoring & Dispatch System — Stop All Services
#  Double-click this file to shut everything down cleanly
# ============================================================

GREEN='\033[0;32m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; NC='\033[0m'
info()    { echo -e "${GREEN}[✓]${NC} $*"; }
warn()    { echo -e "${YELLOW}[!]${NC} $*"; }
section() { echo -e "\n${GREEN}━━━ $* ━━━${NC}"; }

section "Stopping Smart Monitoring & Dispatch System"

stop_process() {
  local label="$1"; local pattern="$2"
  local pids
  pids=$(pgrep -f "$pattern" 2>/dev/null || true)
  if [ -n "$pids" ]; then
    echo "$pids" | xargs kill -TERM 2>/dev/null || true
    sleep 1
    # Force kill if still alive
    pids=$(pgrep -f "$pattern" 2>/dev/null || true)
    [ -n "$pids" ] && echo "$pids" | xargs kill -KILL 2>/dev/null || true
    info "$label stopped"
  else
    warn "$label was not running"
  fi
}

stop_process "Backend (Flask)"           "app_simple.py"
stop_process "YOLO multi-camera runner"  "run_multi_camera.py"
stop_process "YOLO video handler"        "video_stream_handler.py"
stop_process "Frontend (React)"          "react-scripts start"

section "All services stopped"
echo ""
echo "  Run ./start.command to restart the system."
echo ""
