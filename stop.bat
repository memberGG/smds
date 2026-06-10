@echo off
setlocal enabledelayedexpansion
chcp 65001 >nul 2>&1
title SMDS — Stop All Services
color 0C

echo ============================================================
echo   Smart Monitoring ^& Dispatch System — Stop All Services
echo ============================================================
echo.

:: ── Stop Backend (app_simple.py) ──
echo [*] Stopping Backend (Flask)...
set "FOUND=0"
for /f "tokens=2 delims=," %%a in ('tasklist /FI "IMAGENAME eq python.exe" /FO CSV /NH 2^>nul') do (
    set "PID=%%~a"
    wmic process where "ProcessId=!PID!" get CommandLine 2>nul | findstr /C:"app_simple.py" >nul 2>&1
    if !errorlevel! equ 0 (
        taskkill /F /PID !PID! >nul 2>&1
        set "FOUND=1"
    )
)
if "!FOUND!"=="1" ( echo [OK] Backend stopped ) else ( echo [--] Backend was not running )

:: ── Stop YOLO handlers ──
echo [*] Stopping YOLO handlers...
set "FOUND=0"
for /f "tokens=2 delims=," %%a in ('tasklist /FI "IMAGENAME eq python.exe" /FO CSV /NH 2^>nul') do (
    set "PID=%%~a"
    wmic process where "ProcessId=!PID!" get CommandLine 2>nul | findstr /C:"run_multi_camera" >nul 2>&1
    if !errorlevel! equ 0 (
        taskkill /F /PID !PID! >nul 2>&1
        set "FOUND=1"
    )
    wmic process where "ProcessId=!PID!" get CommandLine 2>nul | findstr /C:"video_stream_handler" >nul 2>&1
    if !errorlevel! equ 0 (
        taskkill /F /PID !PID! >nul 2>&1
        set "FOUND=1"
    )
)
if "!FOUND!"=="1" ( echo [OK] YOLO handlers stopped ) else ( echo [--] YOLO was not running )

:: ── Stop Frontend (react-scripts) ──
echo [*] Stopping Frontend (React)...
set "FOUND=0"
for /f "tokens=2 delims=," %%a in ('tasklist /FI "IMAGENAME eq node.exe" /FO CSV /NH 2^>nul') do (
    set "PID=%%~a"
    wmic process where "ProcessId=!PID!" get CommandLine 2>nul | findstr /C:"react-scripts" >nul 2>&1
    if !errorlevel! equ 0 (
        taskkill /F /PID !PID! >nul 2>&1
        set "FOUND=1"
    )
)
if "!FOUND!"=="1" ( echo [OK] Frontend stopped ) else ( echo [--] Frontend was not running )

:: ── Close SMDS-titled windows ──
echo [*] Closing SMDS windows...
taskkill /F /FI "WINDOWTITLE eq SMDS*" >nul 2>&1

echo.
echo ============================================================
echo   All services stopped.
echo ============================================================
echo.
echo   Run start.bat to restart the system.
echo.
timeout /t 5
endlocal
