@echo off
chcp 65001 >nul 2>&1
title SMDS — System Launcher
color 0A

echo ============================================================
echo   Smart Monitoring ^& Dispatch System — One-Click Start
echo ============================================================
echo   Time: %date% %time%
echo.

:: ── Path configuration ──
set "FYP_DIR=%~dp0"
set "FYP_DIR=%FYP_DIR:~0,-1%"
set "BACKEND_DIR=%FYP_DIR%\backend"
set "FRONTEND_DIR=%FYP_DIR%\frontend"
set "CONDA_ENV=smds"
set "BACKEND_PORT=5001"
set "FRONTEND_PORT=3000"

:: ── Detect Python method ──
set "PYTHON_CMD="
set "ACTIVATE_CMD="

:: Check for conda env
where conda >nul 2>&1
if %errorlevel% equ 0 (
    conda env list 2>nul | findstr /C:"%CONDA_ENV%" >nul 2>&1
    if %errorlevel% equ 0 (
        set "ACTIVATE_CMD=call conda activate %CONDA_ENV%"
        set "PYTHON_CMD=python"
        echo [OK] Using Conda environment: %CONDA_ENV%
        goto :env_ready
    )
)

:: Check for venv
if exist "%FYP_DIR%\venv\Scripts\python.exe" (
    set "ACTIVATE_CMD=call "%FYP_DIR%\venv\Scripts\activate.bat""
    set "PYTHON_CMD=python"
    echo [OK] Using virtual environment: %FYP_DIR%\venv
    goto :env_ready
)

:: Fallback to system python
where python >nul 2>&1
if %errorlevel% equ 0 (
    set "ACTIVATE_CMD=echo Using system Python"
    set "PYTHON_CMD=python"
    echo [!] Using system Python (no virtual environment found)
    echo     Run install.bat first for proper setup
    goto :env_ready
)

echo [X] Python not found. Please run install.bat first.
pause
exit /b 1

:env_ready
echo.

:: ── Step 1: Kill existing processes ──
echo ━━━ Stopping existing services (if any) ━━━
echo.
taskkill /F /FI "WINDOWTITLE eq SMDS*" >nul 2>&1
:: Kill by process name patterns
for /f "tokens=2" %%a in ('tasklist /FI "IMAGENAME eq python.exe" /FO LIST 2^>nul ^| findstr "PID:"') do (
    wmic process where "ProcessId=%%a" get CommandLine 2>nul | findstr /C:"app_simple.py" >nul 2>&1 && taskkill /F /PID %%a >nul 2>&1
    wmic process where "ProcessId=%%a" get CommandLine 2>nul | findstr /C:"run_multi_camera.py" >nul 2>&1 && taskkill /F /PID %%a >nul 2>&1
)
:: Kill node/react
for /f "tokens=2" %%a in ('tasklist /FI "IMAGENAME eq node.exe" /FO LIST 2^>nul ^| findstr "PID:"') do (
    wmic process where "ProcessId=%%a" get CommandLine 2>nul | findstr /C:"react-scripts" >nul 2>&1 && taskkill /F /PID %%a >nul 2>&1
)
echo [OK] Old processes cleared
echo.

:: ── Step 2: Check database ──
echo ━━━ Checking database ━━━
echo.
set "DB_PATH=%BACKEND_DIR%\instance\smart_dispatch.db"
if exist "%DB_PATH%" (
    echo [OK] Database found
) else (
    echo [*] Database not found — initialising...
    cd /d "%BACKEND_DIR%"
    %ACTIVATE_CMD%
    %PYTHON_CMD% init_db_simple.py
    echo [OK] Database initialised
)
echo.

:: ── Step 3: Launch Backend ──
echo ━━━ Launching Backend (Flask, port %BACKEND_PORT%) ━━━
echo.
start "SMDS - Backend" cmd /k "title SMDS - Backend ^& color 0B ^& echo ━━━ Backend — Flask + SocketIO ━━━ ^& %ACTIVATE_CMD% ^& cd /d "%BACKEND_DIR%" ^& echo [Backend] Starting on http://0.0.0.0:%BACKEND_PORT% ... ^& %PYTHON_CMD% app_simple.py"
echo [OK] Backend window opened
echo.

:: ── Step 4: Wait for backend ──
echo ━━━ Waiting for backend to be ready ━━━
set WAIT=0
:wait_loop
timeout /t 1 /nobreak >nul
set /a WAIT+=1

:: Use curl if available, otherwise use PowerShell
where curl >nul 2>&1
if %errorlevel% equ 0 (
    curl -s "http://localhost:%BACKEND_PORT%/" >nul 2>&1
    if %errorlevel% equ 0 goto :backend_ready
) else (
    powershell -Command "try { (Invoke-WebRequest -Uri 'http://localhost:%BACKEND_PORT%/' -UseBasicParsing -TimeoutSec 2).StatusCode } catch { exit 1 }" >nul 2>&1
    if %errorlevel% equ 0 goto :backend_ready
)

if %WAIT% geq 30 (
    echo [!] Backend taking longer than expected — continuing anyway
    goto :backend_ready
)
echo   Waiting... (%WAIT%s)
goto :wait_loop

:backend_ready
if %WAIT% lss 30 (
    echo [OK] Backend is up! (%WAIT%s)
)
echo.

:: ── Step 5: Launch YOLO multi-camera ──
echo ━━━ Launching YOLO Multi-Camera Detection ━━━
echo.
start "SMDS - YOLO" cmd /k "title SMDS - YOLO ^& color 0D ^& echo ━━━ YOLO — Multi-Camera Detection ━━━ ^& %ACTIVATE_CMD% ^& cd /d "%BACKEND_DIR%" ^& echo [YOLO] Starting multi-camera detection... ^& %PYTHON_CMD% run_multi_camera.py"
echo [OK] YOLO window opened
echo.

:: ── Step 6: Launch Frontend ──
echo ━━━ Launching Frontend (React, port %FRONTEND_PORT%) ━━━
echo.
start "SMDS - Frontend" cmd /k "title SMDS - Frontend ^& color 0E ^& echo ━━━ Frontend — React Web Console ━━━ ^& cd /d "%FRONTEND_DIR%" ^& echo [Frontend] Starting on http://localhost:%FRONTEND_PORT% ... ^& npm start"
echo [OK] Frontend window opened
echo.

:: ── Step 7: Wait for frontend and open browser ──
echo ━━━ Waiting for frontend to compile ━━━
echo   (React takes 10-20 seconds to compile on first start...)
timeout /t 8 /nobreak >nul

set FWAIT=0
:fwait_loop
timeout /t 2 /nobreak >nul
set /a FWAIT+=1

where curl >nul 2>&1
if %errorlevel% equ 0 (
    curl -s "http://localhost:%FRONTEND_PORT%" >nul 2>&1
    if %errorlevel% equ 0 goto :frontend_ready
) else (
    powershell -Command "try { (Invoke-WebRequest -Uri 'http://localhost:%FRONTEND_PORT%/' -UseBasicParsing -TimeoutSec 2).StatusCode } catch { exit 1 }" >nul 2>&1
    if %errorlevel% equ 0 goto :frontend_ready
)

if %FWAIT% geq 30 (
    echo [!] Frontend taking longer — opening browser anyway
    goto :frontend_ready
)
echo   Compiling... (%FWAIT%x2s)
goto :fwait_loop

:frontend_ready
echo [OK] Frontend ready!
echo.
start "" "http://localhost:%FRONTEND_PORT%"
echo [OK] Browser opened at http://localhost:%FRONTEND_PORT%

:: ── Done ──
echo.
echo ============================================================
echo   All services launched!
echo ============================================================
echo.
echo   Web Console  :  http://localhost:%FRONTEND_PORT%
echo   Backend API  :  http://localhost:%BACKEND_PORT%
echo   YOLO stream  :  see YOLO window
echo.
echo   Login: admin / admin123  or  operator / operator123
echo.
echo   To stop: double-click stop.bat or close all SMDS windows
echo.
echo   (You can close this window now)
echo.
pause
