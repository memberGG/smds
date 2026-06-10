# Smart Monitoring & Dispatch System (SMDS)

An end-to-end platform for real-time crowd monitoring, AI-assisted analytics, and field staff dispatch in public venues.

**Stack:** Flask + Socket.IO · React/TypeScript · YOLOv8 + ByteTrack · Android (Kotlin/Compose)

---

## Features

| Module | Description |
|--------|-------------|
| **Object Detection** | YOLOv8s person detection with ByteTrack multi-object tracking |
| **Live Map Console** | Detections mapped to GPS coordinates on an interactive Leaflet map |
| **Crowd Prediction** | Short-term trend forecasting via OLS linear regression |
| **Event Descriptions** | Rule-based NLG converts raw metrics into operator briefings |
| **Task Dispatch** | Web console assigns tasks; Android app receives them in real time |
| **GPS Tracking** | Field staff locations broadcast over WebSocket to the map |
| **Multi-Camera** | Configurable camera zones via `backend/cameras.json` |

---

## Project Structure

```
FYP/
├── backend/          # Flask API, WebSocket, YOLO pipeline, SQLite DB
├── frontend/         # React web console (map, dashboard, AI panel)
├── mobile/           # Android staff app (Kotlin / Jetpack Compose)
├── videos/           # Place your camera footage here (not in repo)
├── assets/           # Report diagrams and screenshots
├── docs/             # API docs, reports, presentation materials
├── start.command     # One-click launch (macOS)
├── start.bat         # One-click launch (Windows)
├── install.command   # One-click setup (macOS)
└── install.bat       # One-click setup (Windows)
```

---

## Quick Start

### Prerequisites

- **Python 3.11** (via [Miniconda](https://docs.conda.io/en/latest/miniconda.html) recommended)
- **Node.js 18+** LTS
- **Android Studio** (only if building the mobile app)

> Use Python 3.11. OpenCV and YOLO may have issues on Python 3.12+.

### macOS

```bash
# 1. Install dependencies
./install.command        # or double-click in Finder

# 2. Add your video files to videos/ and edit backend/cameras.json

# 3. Launch all services
./start.command          # opens Backend, YOLO, Frontend in separate tabs

# 4. Open http://localhost:3000
```

### Windows

```bat
install.bat    :: one-click setup
start.bat      :: launch all services
stop.bat       :: stop all services
```

See [WINDOWS_README.md](WINDOWS_README.md) for detailed Windows instructions.

### Manual Setup

```bash
# Backend
conda create -n smds python=3.11 -y
conda activate smds
cd backend
pip install -r requirements.txt
python init_db_simple.py
python app_simple.py          # http://localhost:5001

# YOLO (separate terminal)
cd backend
python run_multi_camera.py

# Frontend (separate terminal)
cd frontend
cp .env.example .env
npm install
npm start                     # http://localhost:3000
```

### Default Accounts

| Role     | Username  | Password     |
|----------|-----------|--------------|
| Admin    | admin     | admin123     |
| Operator | operator  | operator123  |

> Change these credentials before any production deployment.

---

## Camera Configuration

Edit `backend/cameras.json`:

```json
[
  {
    "camera_id": 1,
    "source": "0",
    "lat": 22.3064,
    "lng": 114.2512,
    "label": "Zone A"
  },
  {
    "camera_id": 2,
    "source": "../videos/home_2.MOV",
    "lat": 22.3057,
    "lng": 114.2509,
    "label": "Zone B"
  }
]
```

- `"0"` = live webcam
- `"../videos/file.MOV"` = video file path relative to `backend/`

The YOLO model (`yolov8s.pt`) is downloaded automatically on first run by Ultralytics.

---

## Mobile App

Open the `mobile/` folder in Android Studio and build to a device or emulator.

Set the backend server IP in the app to your machine's LAN address (e.g. `192.168.1.10:5001`) so the phone can reach the Flask API.

---

## API Documentation

See [docs/API.md](docs/API.md) for the full REST and WebSocket reference.

---

## Documentation

| File | Description |
|------|-------------|
| [docs/API.md](docs/API.md) | REST & WebSocket API reference |
| [docs/FULL_REPORT.html](docs/FULL_REPORT.html) | Full FYP technical report (print to PDF) |
| [docs/FYP_PRESENTATION.html](docs/FYP_PRESENTATION.html) | Reveal.js presentation slides |
| [WINDOWS_README.md](WINDOWS_README.md) | Windows setup guide |

---

## Environment Variables

**Backend** (`backend/.env` — copy from `.env.example`):

| Variable | Default | Description |
|----------|---------|-------------|
| `SECRET_KEY` | dev value | Flask session secret |
| `JWT_SECRET_KEY` | dev value | JWT signing key |
| `FLASK_DEBUG` | `false` | Enable Flask debug mode |
| `BACKEND_PORT` | `5001` | API server port |

**Frontend** (`frontend/.env` — copy from `.env.example`):

| Variable | Default | Description |
|----------|---------|-------------|
| `REACT_APP_API_URL` | `http://localhost:5001` | Backend REST URL |
| `REACT_APP_SOCKET_URL` | `http://localhost:5001` | WebSocket URL |

---

## License

This project was developed as a Final Year Project (FYP) at HKIVE.  
For academic and educational use. Contact the author for commercial licensing.
