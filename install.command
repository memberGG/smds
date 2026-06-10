#!/bin/bash
# ============================================================
#  Smart Monitoring & Dispatch System — One-Click Setup (macOS)
#  Double-click in Finder to install all dependencies
# ============================================================

set -uo pipefail

FYP_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKEND_DIR="$FYP_DIR/backend"
FRONTEND_DIR="$FYP_DIR/frontend"
CONDA_ENV="${CONDA_ENV:-smds}"

GREEN='\033[0;32m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; NC='\033[0m'
info()  { echo -e "${GREEN}[OK]${NC} $*"; }
warn()  { echo -e "${YELLOW}[!]${NC} $*"; }
error() { echo -e "${RED}[X]${NC} $*"; }
section() { echo -e "\n${GREEN}=== $* ===${NC}"; }

section "SMDS — Environment Setup"
echo "  Project : $FYP_DIR"
echo "  Conda   : $CONDA_ENV"

# ── Resolve conda ───────────────────────────────────────────
CONDA_BIN="$(command -v conda || true)"
if [ -z "$CONDA_BIN" ]; then
  for candidate in \
      "$HOME/miniconda3/bin/conda" \
      "$HOME/anaconda3/bin/conda" \
      "/opt/miniconda3/bin/conda" \
      "/opt/anaconda3/bin/conda" \
      "/opt/homebrew/Caskroom/miniconda/base/bin/conda"; do
    [ -x "$candidate" ] && CONDA_BIN="$candidate" && break
  done
fi

USE_CONDA=false
PYTHON_BIN=""

if [ -n "$CONDA_BIN" ]; then
  CONDA_BASE="$("$CONDA_BIN" info --base 2>/dev/null)"
  # shellcheck disable=SC1091
  source "$CONDA_BASE/etc/profile.d/conda.sh"

  if conda env list | awk '{print $1}' | grep -qx "$CONDA_ENV"; then
    info "Conda environment '$CONDA_ENV' already exists"
  else
    warn "Creating Conda environment '$CONDA_ENV' (Python 3.11)..."
    conda create -n "$CONDA_ENV" python=3.11 -y
  fi
  conda activate "$CONDA_ENV"
  PYTHON_BIN="$CONDA_BASE/envs/$CONDA_ENV/bin/python"
  USE_CONDA=true
  info "Using Conda: $PYTHON_BIN"
else
  warn "Conda not found — falling back to system Python"
  if ! command -v python3 >/dev/null 2>&1; then
    error "Python 3 not found. Install Miniconda: https://docs.conda.io/en/latest/miniconda.html"
    read -r -p "Press Enter to exit..."
    exit 1
  fi
  VENV_DIR="$FYP_DIR/venv"
  if [ ! -x "$VENV_DIR/bin/python" ]; then
    warn "Creating virtual environment at $VENV_DIR ..."
    python3 -m venv "$VENV_DIR"
  fi
  # shellcheck disable=SC1091
  source "$VENV_DIR/bin/activate"
  PYTHON_BIN="$VENV_DIR/bin/python"
  info "Using venv: $PYTHON_BIN"
fi

# ── Python packages ─────────────────────────────────────────
section "Installing Python packages"
cd "$BACKEND_DIR"
"$PYTHON_BIN" -m pip install --upgrade pip
if ! "$PYTHON_BIN" -m pip install -r requirements.txt; then
  warn "requirements.txt failed — installing core packages individually..."
  "$PYTHON_BIN" -m pip install \
    Flask==3.0.0 Flask-SocketIO==5.3.5 Flask-SQLAlchemy==3.1.1 \
    Flask-CORS==4.0.0 Flask-JWT-Extended==4.6.0 bcrypt==4.1.2 \
    PyJWT==2.8.0 eventlet==0.35.2 python-dotenv==1.0.0 requests \
    "numpy>=1.24.0,<2" opencv-python==4.9.0.80 ultralytics==8.1.0 Pillow
fi
info "Python packages installed"

# ── Node.js ─────────────────────────────────────────────────
section "Checking Node.js"
if ! command -v node >/dev/null 2>&1; then
  error "Node.js not found. Install LTS from: https://nodejs.org/"
  read -r -p "Press Enter to exit..."
  exit 1
fi
info "Node $(node --version) / npm $(npm --version)"

# ── Frontend packages ─────────────────────────────────────────
section "Installing frontend packages"
cd "$FRONTEND_DIR"
if [ ! -f .env ] && [ -f .env.example ]; then
  cp .env.example .env
  info "Created frontend/.env from .env.example"
fi
if [ -d node_modules ]; then
  info "node_modules exists — skipping npm install"
else
  npm install
  info "Frontend packages installed"
fi

# ── Database ────────────────────────────────────────────────
section "Initialising database"
cd "$BACKEND_DIR"
DB_PATH="$BACKEND_DIR/instance/smart_dispatch.db"
if [ -f "$DB_PATH" ]; then
  info "Database already exists: $DB_PATH"
else
  "$PYTHON_BIN" init_db_simple.py
  info "Database initialised"
fi

# ── Done ────────────────────────────────────────────────────
section "Installation complete"
echo ""
echo "  Next steps:"
echo "    1. Place video files in:  $FYP_DIR/videos/"
echo "    2. Edit backend/cameras.json for your camera sources and GPS"
echo "    3. Double-click start.command to launch the system"
echo ""
echo "  Default login:"
echo "    admin / admin123"
echo "    operator / operator123"
echo ""
read -r -p "Press Enter to close..."
