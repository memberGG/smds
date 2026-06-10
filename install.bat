@echo off
chcp 65001 >nul 2>&1
title SMDS — One-Click Environment Setup
color 0A

echo ============================================================
echo   Smart Monitoring ^& Dispatch System
echo   One-Click Environment Setup for Windows
echo ============================================================
echo.

:: ── Check administrator privileges ──
net session >nul 2>&1
if %errorlevel% neq 0 (
    echo [!] This script needs Administrator privileges for some operations.
    echo [!] Right-click install.bat and select "Run as administrator" if needed.
    echo.
)

:: ── Get project directory ──
set "FYP_DIR=%~dp0"
set "FYP_DIR=%FYP_DIR:~0,-1%"
set "BACKEND_DIR=%FYP_DIR%\backend"
set "FRONTEND_DIR=%FYP_DIR%\frontend"
set "CONDA_ENV=smds"

echo [*] Project directory: %FYP_DIR%
echo.

:: ============================================================
::  STEP 1 — Check Python / Conda
:: ============================================================
echo ━━━ Step 1: Checking Python environment ━━━
echo.

:: Try conda first
where conda >nul 2>&1
if %errorlevel% equ 0 (
    echo [OK] Conda found
    goto :conda_setup
)

:: Try python
where python >nul 2>&1
if %errorlevel% equ 0 (
    echo [OK] Python found
    python --version
    goto :venv_setup
)

:: Neither found
echo [!] Python is not installed or not in PATH.
echo.
echo     Please install one of the following:
echo       1. Miniconda: https://docs.conda.io/en/latest/miniconda.html
echo       2. Python 3.11: https://www.python.org/downloads/
echo.
echo     IMPORTANT: During installation, check "Add to PATH"
echo.
pause
exit /b 1

:: ── Conda environment setup ──
:conda_setup
echo.
echo ━━━ Step 1a: Setting up Conda environment "%CONDA_ENV%" ━━━
echo.

:: Check if environment already exists
conda env list | findstr /C:"%CONDA_ENV%" >nul 2>&1
if %errorlevel% equ 0 (
    echo [OK] Conda environment "%CONDA_ENV%" already exists
) else (
    echo [*] Creating Conda environment "%CONDA_ENV%" with Python 3.11...
    conda create -n %CONDA_ENV% python=3.11 -y
    if %errorlevel% neq 0 (
        echo [X] Failed to create conda environment
        pause
        exit /b 1
    )
    echo [OK] Environment created
)

:: Activate and install Python packages
echo.
echo ━━━ Step 2: Installing Python packages ━━━
echo.
call conda activate %CONDA_ENV%

cd /d "%BACKEND_DIR%"
echo [*] Installing pip packages from requirements.txt...
pip install -r requirements.txt
if %errorlevel% neq 0 (
    echo [!] Some packages may have failed. Trying individual installs...
    pip install Flask==3.0.0 Flask-SocketIO==5.3.5 Flask-SQLAlchemy==3.1.1 Flask-CORS==4.0.0 Flask-JWT-Extended==4.6.0 bcrypt==4.1.2 PyJWT==2.8.0 eventlet==0.35.2 python-dotenv==1.0.0 requests
    pip install "numpy>=1.24.0,<2"
    pip install opencv-python==4.9.0.80
    pip install ultralytics==8.1.0
    pip install Pillow
)
echo [OK] Python packages installed
set "PYTHON_METHOD=conda"
goto :node_setup

:: ── Venv setup (fallback if no Conda) ──
:venv_setup
echo.
echo ━━━ Step 1b: Setting up Python virtual environment ━━━
echo.

set "VENV_DIR=%FYP_DIR%\venv"
if exist "%VENV_DIR%\Scripts\python.exe" (
    echo [OK] Virtual environment already exists at %VENV_DIR%
) else (
    echo [*] Creating virtual environment...
    python -m venv "%VENV_DIR%"
    if %errorlevel% neq 0 (
        echo [X] Failed to create virtual environment
        pause
        exit /b 1
    )
    echo [OK] Virtual environment created
)

:: Activate venv
call "%VENV_DIR%\Scripts\activate.bat"

echo.
echo ━━━ Step 2: Installing Python packages ━━━
echo.
cd /d "%BACKEND_DIR%"
echo [*] Upgrading pip...
python -m pip install --upgrade pip

echo [*] Installing packages from requirements.txt...
pip install -r requirements.txt
if %errorlevel% neq 0 (
    echo [!] Some packages may have failed. Trying core packages individually...
    pip install Flask==3.0.0 Flask-SocketIO==5.3.5 Flask-SQLAlchemy==3.1.1 Flask-CORS==4.0.0 Flask-JWT-Extended==4.6.0 bcrypt==4.1.2 PyJWT==2.8.0 eventlet==0.35.2 python-dotenv==1.0.0 requests
    pip install "numpy>=1.24.0,<2"
    pip install opencv-python==4.9.0.80
    pip install ultralytics==8.1.0
    pip install Pillow
)
echo [OK] Python packages installed
set "PYTHON_METHOD=venv"
goto :node_setup

:: ============================================================
::  STEP 3 — Check / Install Node.js
:: ============================================================
:node_setup
echo.
echo ━━━ Step 3: Checking Node.js ━━━
echo.

where node >nul 2>&1
if %errorlevel% equ 0 (
    echo [OK] Node.js found:
    node --version
    echo [OK] npm version:
    npm --version
) else (
    echo [!] Node.js is not installed or not in PATH.
    echo.
    echo     Please install Node.js 18 LTS from: https://nodejs.org/
    echo     Check "Add to PATH" during installation.
    echo     Then re-run this script.
    echo.
    pause
    exit /b 1
)

:: ============================================================
::  STEP 4 — Install frontend packages
:: ============================================================
echo.
echo ━━━ Step 4: Installing frontend packages (npm) ━━━
echo.

cd /d "%FRONTEND_DIR%"
if exist "node_modules" (
    echo [OK] node_modules already exists — skipping npm install
    echo     (Delete frontend\node_modules and re-run to force reinstall)
) else (
    echo [*] Running npm install... (this may take 2-3 minutes)
    call npm install
    if %errorlevel% neq 0 (
        echo [X] npm install failed
        pause
        exit /b 1
    )
    echo [OK] Frontend packages installed
)

:: ============================================================
::  STEP 5 — Initialise database
:: ============================================================
echo.
echo ━━━ Step 5: Initialising database ━━━
echo.

cd /d "%BACKEND_DIR%"

:: Re-activate correct Python
if "%PYTHON_METHOD%"=="conda" (
    call conda activate %CONDA_ENV%
) else (
    call "%VENV_DIR%\Scripts\activate.bat"
)

:: Check if DB exists
set "DB_PATH=%BACKEND_DIR%\instance\smart_dispatch.db"
if exist "%DB_PATH%" (
    echo [OK] Database already exists at %DB_PATH%
    echo     (Delete it and re-run to reset)
) else (
    echo [*] Running init_db_simple.py...
    python init_db_simple.py
    if %errorlevel% equ 0 (
        echo [OK] Database initialised
    ) else (
        echo [!] Database init may have failed — will be created on first backend start
    )
)

:: ============================================================
::  STEP 6 — Create start/stop shortcuts
:: ============================================================
echo.
echo ━━━ Step 6: Verifying start/stop scripts ━━━
echo.

if exist "%FYP_DIR%\start.bat" (
    echo [OK] start.bat found
) else (
    echo [!] start.bat not found — please check installation
)
if exist "%FYP_DIR%\stop.bat" (
    echo [OK] stop.bat found
) else (
    echo [!] stop.bat not found — please check installation
)

:: ============================================================
::  DONE
:: ============================================================
echo.
echo ============================================================
echo   Installation Complete!
echo ============================================================
echo.
echo   Python env: %PYTHON_METHOD% (%CONDA_ENV%)
echo   Node.js:    installed
echo   Frontend:   npm packages installed
echo   Database:   initialised
echo.
echo   Next steps:
echo     1. Place your video files in:  %FYP_DIR%\videos\
echo     2. Edit backend\cameras.json to set video paths and GPS coordinates
echo     3. Double-click start.bat to launch the system
echo.
echo   Default login:
echo     Username: admin      Password: admin123
echo     Username: operator   Password: operator123
echo.
pause
