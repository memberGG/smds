# Smart Monitoring & Dispatch System — Windows Setup Guide

## Prerequisites

Before running `install.bat`, please install these two programs:

### 1. Python 3.11 (via Miniconda — Recommended)

- Download **Miniconda** (Windows 64-bit): https://docs.conda.io/en/latest/miniconda.html
- During installation:
  - **Check** "Add Miniconda3 to my PATH environment variable"
  - **Check** "Register Miniconda3 as my default Python 3.11"
- After installation, open a **new** Command Prompt and verify:
  ```
  conda --version
  python --version
  ```

**Alternative:** You can install Python 3.11 directly from https://www.python.org/downloads/release/python-3119/
- During installation, **check** "Add Python 3.11 to PATH"

> **Important:** Do NOT use Python 3.12 or 3.13 — OpenCV and YOLO have compatibility issues with these versions.

### 2. Node.js 18 LTS

- Download from: https://nodejs.org/en/download/
- Choose the **LTS** version (18.x or 20.x)
- During installation, keep all default options (this adds Node.js and npm to PATH)
- After installation, open a **new** Command Prompt and verify:
  ```
  node --version
  npm --version
  ```

---

## Installation (One-Click)

1. Copy the entire `FYP` folder to your Windows computer (e.g. `C:\Users\YourName\Desktop\FYP`)
2. Place your video files (`.MOV`, `.MP4`) in the `FYP\videos\` folder
3. **Double-click `install.bat`**

The script will automatically:
- Detect your Python installation (Conda or system Python)
- Create a virtual environment (`smds`)
- Install all Python packages (Flask, YOLOv8, OpenCV, etc.)
- Install all frontend packages (React, Leaflet, Socket.IO, etc.)
- Initialise the SQLite database with default accounts

**Expected time:** 3–5 minutes (depends on internet speed)

---

## Start the System (One-Click)

**Double-click `start.bat`**

This will:
1. Kill any previously running services
2. Check the database exists
3. Open a new window for the **Flask Backend** (blue)
4. Wait for the backend to be ready
5. Open a new window for **YOLO Multi-Camera Detection** (purple)
6. Open a new window for the **React Frontend** (yellow)
7. Open your browser at `http://localhost:3000`

You will see **3 new Command Prompt windows** (one per service) plus your browser.

### Login

| Account  | Username   | Password    |
|----------|-----------|-------------|
| Admin    | admin     | admin123    |
| Operator | operator  | operator123 |

---

## Stop the System (One-Click)

**Double-click `stop.bat`**

This will cleanly terminate all running Backend, YOLO, and Frontend processes.

Alternatively, you can simply close the three SMDS Command Prompt windows.

---

## Camera Configuration

Edit `backend\cameras.json` to configure your camera sources:

```json
[
  {
    "camera_id": 1,
    "source": "../videos/your_video.mp4",
    "lat": 22.3064,
    "lng": 114.2512,
    "label": "Zone A"
  },
  {
    "camera_id": 2,
    "source": "../videos/another_video.mp4",
    "lat": 22.3057,
    "lng": 114.2509,
    "label": "Zone B"
  }
]
```

- `source` — Path to video file (relative to `backend/`), webcam index (`0`), or RTSP URL
- `lat` / `lng` — GPS anchor coordinates for geo-locating detections on the map
- `label` — Display name shown on the map

---

## File Structure

```
FYP/
├── install.bat          ← One-click install (run first)
├── start.bat            ← One-click start
├── stop.bat             ← One-click stop
├── start.command        ← macOS start (ignore on Windows)
├── stop.command         ← macOS stop (ignore on Windows)
├── WINDOWS_README.md    ← This file
│
├── backend/
│   ├── app_simple.py           ← Flask backend server
│   ├── run_multi_camera.py     ← Multi-camera YOLO orchestrator
│   ├── video_stream_handler.py ← Per-camera YOLO processor
│   ├── init_db_simple.py       ← Database initialiser
│   ├── cameras.json            ← Camera configuration
│   └── requirements.txt        ← Python dependencies
│
├── frontend/
│   ├── src/                    ← React source code
│   └── package.json            ← Node.js dependencies
│
├── mobile/                     ← Android app (Kotlin)
├── videos/                     ← Place video files here
├── assets/                     ← Generated images for reports
└── docs/                       ← Reports and documentation
```

---

## Troubleshooting

### "Python is not recognised"
- Make sure Python/Conda was installed with "Add to PATH" checked
- Open a **new** Command Prompt window after installation
- Run `python --version` to verify

### "npm is not recognised"
- Make sure Node.js was installed with the default options
- Open a **new** Command Prompt window after installation
- Run `node --version` to verify

### Backend fails to start (port 5001 in use)
- Another process may be using port 5001
- Run `stop.bat` first, then try `start.bat` again
- Or run: `netstat -ano | findstr :5001` to find and kill the process

### YOLO model download on first run
- The first time the YOLO handler starts, it downloads `yolov8s.pt` (~22 MB)
- This requires internet access on the first run only
- Subsequent runs use the cached model

### NumPy / OpenCV error
- Make sure you are using the `smds` conda environment or the `venv`
- Run: `pip install "numpy>=1.24.0,<2" opencv-python==4.9.0.80`

### Frontend compilation error
- Delete `frontend\node_modules` and re-run `install.bat`
- Or manually: `cd frontend && npm install`

### Mobile app connection
- The Android app connects to the backend server
- In the app Settings, set the server URL to: `http://<your-windows-IP>:5001`
- Find your IP with: `ipconfig` (look for IPv4 Address under Wi-Fi or Ethernet)
- Make sure your phone and computer are on the same Wi-Fi network
