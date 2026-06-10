#!/usr/bin/env python3
"""
Multi-camera YOLO runner.
Each camera runs in its own background thread with its own VideoStreamHandler.

Usage:
    python run_multi_camera.py                     # uses cameras.json
    python run_multi_camera.py my_cameras.json     # custom config file
    python run_multi_camera.py --no-detection      # skip YOLO (display only)

cameras.json format:
[
  {
    "camera_id": 1,
    "source": "path/to/video.mp4",   <- or 0 for webcam, or rtsp:// URL
    "lat": 22.3316,
    "lng": 114.1501,
    "label": "Zone A - Main Entrance"
  },
  { ... }
]
"""

import sys
import os
import json
import threading
import time

# Ensure backend dir is on path
_BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)
os.chdir(_BACKEND_DIR)

from video_stream_handler import VideoStreamHandler


def _run_camera(cfg: dict, enable_detection: bool):
    """Thread target: start one VideoStreamHandler and block until it finishes."""
    cam_id   = cfg["camera_id"]
    source   = cfg["source"]
    location = {"lat": cfg["lat"], "lng": cfg["lng"]}
    label    = cfg.get("label", f"Camera {cam_id}")

    print(f"\n[Multi-cam] Starting Camera {cam_id} — {label}")
    print(f"[Multi-cam]   Source  : {source}")
    print(f"[Multi-cam]   Location: {location['lat']}, {location['lng']}")

    handler = VideoStreamHandler(
        source=source,
        camera_id=cam_id,
        location=location,
        enable_detection=enable_detection,
        headless=True   # cv2.imshow must run on main thread; use web Live Monitor instead
    )
    handler.start()
    print(f"[Multi-cam] Camera {cam_id} finished.")


def main():
    # ----- parse args -----
    enable_detection = "--no-detection" not in sys.argv
    config_path = None
    for arg in sys.argv[1:]:
        if arg.startswith("--"):
            continue
        config_path = arg
        break

    if config_path is None:
        config_path = os.path.join(_BACKEND_DIR, "cameras.json")

    if not os.path.isfile(config_path):
        print(f"[Multi-cam] ERROR: Config file not found: {config_path}")
        print("  Create cameras.json in backend/ or pass a path as argument.")
        sys.exit(1)

    with open(config_path, "r") as f:
        cameras = json.load(f)

    if not cameras:
        print("[Multi-cam] ERROR: No cameras defined in config.")
        sys.exit(1)

    print(f"\n{'='*60}")
    print(f"  Multi-Camera YOLO Runner")
    print(f"  Config : {config_path}")
    print(f"  Cameras: {len(cameras)}")
    print(f"  YOLO   : {'Enabled' if enable_detection else 'Disabled'}")
    print(f"{'='*60}")

    # ----- launch one thread per camera -----
    threads = []
    for cfg in cameras:
        t = threading.Thread(
            target=_run_camera,
            args=(cfg, enable_detection),
            daemon=True,
            name=f"cam-{cfg['camera_id']}"
        )
        t.start()
        threads.append(t)
        # small stagger so YOLO model loads don't collide
        time.sleep(1.5)

    print(f"\n[Multi-cam] All {len(cameras)} camera threads started. Press Ctrl+C to stop.\n")

    try:
        # Keep main thread alive; daemon threads stop when main exits
        while any(t.is_alive() for t in threads):
            time.sleep(1)
    except KeyboardInterrupt:
        print("\n[Multi-cam] Interrupted. Stopping all cameras...")

    print("[Multi-cam] Done.")


if __name__ == "__main__":
    main()
