#!/bin/bash
# ============================================================
#  Smart Monitoring & Dispatch System — One-Click Launcher
#  Double-click in Finder to start the whole system on macOS
# ============================================================

set -uo pipefail

# ── Path configuration ─────────────────────────────────────
FYP_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKEND_DIR="$FYP_DIR/backend"
FRONTEND_DIR="$FYP_DIR/frontend"
CONDA_ENV="${CONDA_ENV:-smds}"
BACKEND_PORT="${BACKEND_PORT:-5001}"
FRONTEND_PORT="${FRONTEND_PORT:-3000}"

# ── Colour output helpers ───────────────────────────────────
GREEN='\033[0;32m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; NC='\033[0m'
info()    { echo -e "${GREEN}[OK]${NC} $*"; }
warn()    { echo -e "${YELLOW}[!]${NC} $*"; }
error()   { echo -e "${RED}[X]${NC} $*"; }
section() { echo -e "\n${GREEN}=== $* ===${NC}"; }

# ── Resolve conda installation dynamically ─────────────────
CONDA_BIN="$(command -v conda || true)"
if [ -z "$CONDA_BIN" ]; then
  for candidate in \
      "$HOME/miniconda3/bin/conda" \
      "$HOME/anaconda3/bin/conda" \
      "/opt/miniconda3/bin/conda" \
      "/opt/anaconda3/bin/conda" \
      "/opt/homebrew/Caskroom/miniconda/base/bin/conda"; do
    if [ -x "$candidate" ]; then
      CONDA_BIN="$candidate"
      break
    fi
  done
fi

if [ -z "$CONDA_BIN" ]; then
  error "Conda not found. Install Miniconda first: https://docs.conda.io/en/latest/miniconda.html"
  exit 1
fi

CONDA_BASE="$("$CONDA_BIN" info --base 2>/dev/null)"
if [ -z "$CONDA_BASE" ] || [ ! -d "$CONDA_BASE" ]; then
  error "Could not resolve conda base directory."
  exit 1
fi

# Source conda for current shell
# shellcheck disable=SC1091
source "$CONDA_BASE/etc/profile.d/conda.sh"

PYTHON_BIN="$CONDA_BASE/envs/$CONDA_ENV/bin/python"
if [ ! -x "$PYTHON_BIN" ]; then
  warn "Conda env '$CONDA_ENV' not found at $PYTHON_BIN"
  warn "Falling back to current 'python' in PATH (run install.command to set up env)."
  PYTHON_BIN="python"
fi

# ── Kill helper ─────────────────────────────────────────────
kill_existing() {
  local name="$1"; local signal="${2:-TERM}"
  local pids
  pids=$(pgrep -f "$name" 2>/dev/null || true)
  if [ -n "$pids" ]; then
    echo "$pids" | xargs kill -"$signal" 2>/dev/null || true
  fi
}

section "Smart Monitoring & Dispatch System"
echo "  Project   : $FYP_DIR"
echo "  Conda env : $CONDA_ENV ($CONDA_BASE)"
echo "  Python    : $PYTHON_BIN"
echo "  Time      : $(date '+%Y-%m-%d %H:%M:%S')"

# ── 1. Stop any existing services ──────────────────────────
section "Stopping existing services (if any)"
kill_existing "app_simple.py"
kill_existing "run_multi_camera.py"
kill_existing "video_stream_handler.py"
kill_existing "react-scripts start"
sleep 1
info "Old processes cleared"

# ── 2. Initialise database if missing ───────────────────────
section "Checking database"
DB_PATH="$BACKEND_DIR/instance/smart_dispatch.db"
if [ ! -f "$DB_PATH" ]; then
  warn "Database not found — initialising..."
  cd "$BACKEND_DIR"
  "$PYTHON_BIN" init_db_simple.py
  info "Database initialised at $DB_PATH"
else
  info "Database found: $DB_PATH"
fi

# ── 3. Launch backend in a new Terminal tab ─────────────────
section "Launching Backend (Flask, port $BACKEND_PORT)"
osascript <<EOF
tell application "Terminal"
  activate
  set backendTab to do script "
echo '=== Backend - Flask + SocketIO ==='
source '$CONDA_BASE/etc/profile.d/conda.sh'
conda activate $CONDA_ENV 2>/dev/null || true
cd '$BACKEND_DIR'
echo '[Backend] Starting on http://0.0.0.0:$BACKEND_PORT ...'
'$PYTHON_BIN' app_simple.py
"
  set custom title of backendTab to "SMDS · Backend"
end tell
EOF
info "Backend terminal opened"

# ── 4. Wait for backend to be ready ─────────────────────────
section "Waiting for backend to be ready"
WAIT=0
until curl -s -o /dev/null -w '%{http_code}' "http://localhost:$BACKEND_PORT/health" 2>/dev/null | grep -q "^200$"; do
  WAIT=$((WAIT+1))
  if [ "$WAIT" -gt 30 ]; then
    warn "Backend taking longer than expected — continuing anyway"
    break
  fi
  printf "  Waiting... (%ds)\r" "$WAIT"
  sleep 1
done
[ "$WAIT" -le 30 ] && info "Backend is up! (${WAIT}s)" || true

# ── 5. Launch YOLO multi-camera in a new Terminal tab ───────
section "Launching YOLO Multi-Camera Detection"
osascript <<EOF
tell application "Terminal"
  activate
  set yoloTab to do script "
echo '=== YOLO - Multi-Camera Detection ==='
source '$CONDA_BASE/etc/profile.d/conda.sh'
conda activate $CONDA_ENV 2>/dev/null || true
cd '$BACKEND_DIR'
echo '[YOLO] Starting multi-camera detection...'
'$PYTHON_BIN' run_multi_camera.py
"
  set custom title of yoloTab to "SMDS · YOLO"
end tell
EOF
info "YOLO terminal opened"

# ── 6. Launch frontend in a new Terminal tab ────────────────
section "Launching Frontend (React, port $FRONTEND_PORT)"
osascript <<EOF
tell application "Terminal"
  activate
  set frontendTab to do script "
echo '=== Frontend - React Web Console ==='
cd '$FRONTEND_DIR'
echo '[Frontend] Starting on http://localhost:$FRONTEND_PORT ...'
npm start
"
  set custom title of frontendTab to "SMDS · Frontend"
end tell
EOF
info "Frontend terminal opened"

# ── 7. Wait for frontend and open browser ───────────────────
section "Opening browser"
sleep 6
FRONT_WAIT=0
until curl -s -o /dev/null -w '%{http_code}' "http://localhost:$FRONTEND_PORT" 2>/dev/null | grep -q "^200$"; do
  FRONT_WAIT=$((FRONT_WAIT+1))
  [ "$FRONT_WAIT" -gt 20 ] && break
  sleep 1
done
open "http://localhost:$FRONTEND_PORT"
info "Browser opened at http://localhost:$FRONTEND_PORT"

# ── Done ────────────────────────────────────────────────────
section "All services launched"
echo ""
echo "  Web Console : http://localhost:$FRONTEND_PORT"
echo "  Backend API : http://localhost:$BACKEND_PORT"
echo "  YOLO stream : see YOLO terminal"
echo "  Mobile app  : set server IP to $(ipconfig getifaddr en0 2>/dev/null || echo '<your-IP>'):$BACKEND_PORT"
echo ""
echo "  Login: admin / admin123  ·  operator / operator123"
echo ""
echo "  To stop all services, run: ./stop.command"
echo ""
