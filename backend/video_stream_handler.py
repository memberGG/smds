#!/usr/bin/env python3
"""
Video stream handler — real-time YOLO detection and result forwarding.
Supports video files, webcams, and RTSP/HTTP streams.
"""

import cv2
import os
import sys
import time
import json
import base64
import threading
from datetime import datetime, timezone
from pathlib import Path

# Ensure backend directory is on path so 'models' can be imported when run from any cwd
_BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)
os.chdir(_BACKEND_DIR)  # so yolov8s.pt and .api_token are found in backend/

# Optional: requests for API calls
try:
    import requests
    REQUESTS_AVAILABLE = True
except ImportError:
    print("Warning: requests module not available. API calls will be disabled.")
    print("Install with: pip install requests")
    REQUESTS_AVAILABLE = False

# Optional: YOLO detector
try:
    from models.yolo_detector import YOLODetector
    from models.analytics import CongestionAnalyzer
    YOLO_AVAILABLE = True
except ImportError as e:
    print("Warning: YOLO detector not available.")
    print(f"  Reason: {e}")
    print("  Fix: pip install ultralytics  (and run from backend/ if needed)")
    YOLO_AVAILABLE = False

# Configuration
API_BASE_URL = os.environ.get('API_BASE_URL', 'http://localhost:5001')
API_TOKEN = os.environ.get('API_TOKEN', '')
# Optional: override with an aerial/drone-specific model, e.g. YOLO_MODEL_PATH=aerial_person.pt
YOLO_MODEL_PATH = os.environ.get('YOLO_MODEL_PATH', '')

# Load API token from file if not set via env var
if not API_TOKEN:
    token_file = os.path.join(os.path.dirname(__file__), '.api_token')
    if os.path.exists(token_file):
        try:
            with open(token_file, 'r') as f:
                API_TOKEN = f.read().strip()
            print(f"✓ Loaded API token from {token_file}")
        except Exception as e:
            print(f"⚠ Could not read token file: {e}")


def _is_webcam_index(source) -> bool:
    """True if source should be opened as an integer camera index (0, 1, ...)."""
    if isinstance(source, int):
        return True
    if isinstance(source, str):
        return source.strip().isdigit()
    return False


def _is_stream_url(source: str) -> bool:
    s = source.strip().lower()
    return s.startswith("rtsp://") or s.startswith("http://") or s.startswith("https://")


def _resolve_video_file_path(source: str) -> str:
    """
    Resolve a video file path. Tries cwd, backend/, videos/, test_videos/.
    Returns the path to try with cv2.VideoCapture (may still be missing).
    """
    if os.path.isfile(source):
        return os.path.abspath(source)
    if not os.path.isabs(source):
        for base in (
            _BACKEND_DIR,
            os.path.join(_BACKEND_DIR, "videos"),
            os.path.join(_BACKEND_DIR, "test_videos"),
        ):
            cand = os.path.join(base, source)
            if os.path.isfile(cand):
                return cand
            cand = os.path.join(base, os.path.basename(source))
            if os.path.isfile(cand):
                return cand
    return os.path.abspath(source) if not os.path.isabs(source) else source


class VideoStreamHandler:
    def __init__(self, source, camera_id, location, enable_detection=True, headless=False):
        """
        Initialise the video stream handler.

        Args:
            source: video source (file path, webcam index, or stream URL)
            camera_id: unique integer ID for this camera
            location: geographic anchor {'lat': float, 'lng': float}
            enable_detection: whether to run YOLO detection
            headless: True = no cv2.imshow window (required for multi-camera threads on macOS)
        """
        self.source = source
        self.camera_id = camera_id
        self.location = location
        self.enable_detection = enable_detection and YOLO_AVAILABLE
        self.is_running = False
        self.headless = headless
        # Unique window name so multiple cameras can show simultaneously
        self.window_name = f'Camera {camera_id} — Press Q to quit'
        
        # Initialise detector
        if self.enable_detection:
            try:
                # Default yolov8s.pt; override via YOLO_MODEL_PATH env var for aerial models
                model_path = (YOLO_MODEL_PATH or 'yolov8s.pt').strip()
                if not os.path.isabs(model_path) and not os.path.exists(model_path):
                    alt = os.path.join(_BACKEND_DIR, model_path)
                    if os.path.exists(alt):
                        model_path = alt
                
                # Use lower confidence threshold for overhead camera angles
                confidence_threshold = 0.08  # Increase to 0.1 if too many false positives
                self.detector = YOLODetector(model_path=model_path, confidence=confidence_threshold)
                self.analyzer = CongestionAnalyzer()
                print("✓ YOLO detector initialized (person only)")
                print(f"  Model: {model_path}")
                print(f"  Confidence threshold: {confidence_threshold}")
                print("  Note: First run will download the model (~22MB)")
            except Exception as e:
                print(f"✗ Failed to initialize YOLO detector: {e}")
                print("  Continuing without detection...")
                self.enable_detection = False
                self.detector = None
                self.analyzer = None
        else:
            self.detector = None
            self.analyzer = None
    
    def start(self):
        """Start processing the video stream"""
        # Webcam index (0, 1, …) vs URL stream vs video file path — avoid int("video.mp4") crash
        if _is_webcam_index(self.source):
            cam_id = int(self.source) if isinstance(self.source, str) else self.source
            self.cap = cv2.VideoCapture(cam_id)
            is_file = False
        elif isinstance(self.source, str) and _is_stream_url(self.source):
            self.cap = cv2.VideoCapture(self.source)
            is_file = False
        else:
            path = _resolve_video_file_path(self.source) if isinstance(self.source, str) else str(self.source)
            if not os.path.isfile(path):
                print(f"Error: Video file not found: {self.source}")
                print(f"  Resolved path tried: {path}")
                print(f"  Put the file in backend/, backend/videos/, or use a full path.")
                return False
            self.cap = cv2.VideoCapture(path)
            is_file = True
        
        if not self.cap.isOpened():
            print(f"Error: Cannot open video source: {self.source}")
            return False
        
        self.is_running = True
        
        fps = self.cap.get(cv2.CAP_PROP_FPS) if is_file else 30
        # Process more frames per second to improve detection rate
        frame_skip = max(1, int(fps / 5))  # process 5 fps (was 2 fps previously)
        frame_count = 0
        
        print(f"\n{'='*60}")
        print(f"Video Stream Handler Started")
        print(f"{'='*60}")
        print(f"Source: {self.source}")
        print(f"Camera ID: {self.camera_id}")
        print(f"Location: {self.location}")
        print(f"Detection: {'Enabled' if self.enable_detection else 'Disabled'}")
        if not self.enable_detection:
            if not YOLO_AVAILABLE:
                print(f"  Why: YOLO import failed. Run: pip install ultralytics")
            else:
                print(f"  Why: YOLO init failed (see message above) or --no-detection was passed")
            print(f"  Run: pip install ultralytics")
        print(f"Display Window: {'Disabled (headless)' if self.headless else 'Enabled (Press Q to quit)'}")
        print(f"{'='*60}\n")
        
        # Cache last detection result to prevent flickering
        self._last_detection_result = None
        self._last_congestion_data = None
        
        try:
            while self.is_running:
                ret, frame = self.cap.read()
                if not ret:
                    if is_file:
                        # end of video file — restart from beginning
                        self.cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                        continue
                    else:
                        break
                
                frame_count += 1
                
                # Prepare display frame
                display_frame = frame.copy()
                
                # Run detection every 5 frames — balance speed vs. detection rate
                should_detect = (frame_count % 5 == 0) or (self._last_detection_result is None)
                
                if should_detect and self.enable_detection and self.detector:
                    try:
                        # Run detection
                        detection_result = self.detector.detect(frame)
                        
                        if detection_result:
                            # Update cache
                            self._last_detection_result = detection_result
                            
                            # Analyse congestion
                            if self.analyzer:
                                congestion_data = self.analyzer.analyze_congestion(
                                    detection_result,
                                    self.location
                                )
                                self._last_congestion_data = congestion_data
                            else:
                                self._last_congestion_data = None
                            
                            # Send in background thread to avoid blocking playback
                            threading.Thread(
                                target=self._send_detection,
                                args=(detection_result, self._last_congestion_data, frame),
                                daemon=True
                            ).start()
                    except Exception as e:
                        print(f"Detection error: {e}")
                        import traceback
                        traceback.print_exc()
                        # Keep previous result on error to avoid blank frame
                
                # Draw cached detection result if available
                if self._last_detection_result:
                    # Draw detections on frame
                    display_frame = self._draw_detections(display_frame, self._last_detection_result)
                    
                    # Overlay congestion info
                    if self._last_congestion_data:
                        display_frame = self._draw_congestion_info(display_frame, self._last_congestion_data)
                
                # Push annotated frame to Flask backend every 10 frames (~2fps)
                if frame_count % 10 == 0:
                    threading.Thread(
                        target=self._push_frame_to_backend,
                        args=(display_frame,),
                        daemon=True
                    ).start()

                # Show window only in non-headless mode (macOS requires GUI on main thread)
                if not self.headless:
                    cv2.imshow(self.window_name, display_frame)
                    if cv2.waitKey(1) & 0xFF == ord('q'):
                        print("\nStopped by user (Q key pressed)")
                        break
                
                # Throttle playback for video files
                if is_file:
                    time.sleep(0.033)  # ~30 FPS
        
        except KeyboardInterrupt:
            print("\nStopping video stream...")
        finally:
            self.stop()
        
        return True
    
    def _push_frame_to_backend(self, frame):
        """Encode the annotated frame as JPEG and push it to Flask /api/video/push_frame."""
        if not REQUESTS_AVAILABLE:
            return
        try:
            # Resize to max 640 wide for bandwidth efficiency
            h, w = frame.shape[:2]
            max_w = 640
            if w > max_w:
                scale = max_w / w
                frame = cv2.resize(frame, (max_w, int(h * scale)))

            ok, buf = cv2.imencode('.jpg', frame, [cv2.IMWRITE_JPEG_QUALITY, 70])
            if not ok:
                return
            frame_b64 = base64.b64encode(buf.tobytes()).decode('utf-8')
            headers = {'Content-Type': 'application/json'}
            resp = requests.post(
                f'{API_BASE_URL}/api/video/push_frame',
                json={'camera_id': self.camera_id, 'frame': frame_b64},
                headers=headers,
                timeout=2,
            )
            if resp.status_code not in (200, 201):
                print(f"[Frame push] HTTP {resp.status_code}: {resp.text[:100]}")
        except Exception as e:
            print(f"[Frame push error] {e}")

    def _send_detection(self, detection_result, congestion_data, frame):
        """Send detection result to backend API"""
        if not REQUESTS_AVAILABLE:
            # No requests module — print to console only
            counts = detection_result.get('counts', {})
            print(f"[{datetime.now().strftime('%H:%M:%S')}] Detections: {dict(counts)} | "
                  f"Congestion: {congestion_data.get('congestion_level', 0)}")
            return
        
        try:
            # Build per-object map coordinate list (no frame bytes to save bandwidth)
            detections_list = detection_result.get('detections', [])
            objects_on_map = []
            
            for i, det in enumerate(detections_list):
                bbox = det.get('bbox', {})
                class_name = det.get('class', 'unknown')
                confidence = det.get('confidence', 0)
                map_location = self._pixel_to_map_coords(
                    bbox, frame.shape[1], frame.shape[0]
                )
                if map_location:
                    track_id = det.get('track_id')
                    obj_id = f"{self.camera_id}_{class_name}_{track_id or len(objects_on_map)}"
                    objects_on_map.append({
                        'class': class_name,
                        'confidence': confidence,
                        'bbox': bbox,
                        'location': map_location,
                        'id': obj_id,
                        'track_id': track_id  # Stable track ID across frames for frontend dedup / trail display
                    })
            
            data = {
                'camera_id': self.camera_id,
                'detections': detection_result.get('counts', {}),
                'detection_objects': objects_on_map,
                'total_detections': detection_result.get('total', 0),
                'congestion': congestion_data,
                'location': self.location,
                'timestamp': datetime.now(timezone.utc).isoformat()
            }
            
            headers = {'Content-Type': 'application/json'}
            if API_TOKEN:
                headers['Authorization'] = f'Bearer {API_TOKEN}'
            
            response = requests.post(
                f'{API_BASE_URL}/api/analytics/detections',
                json=data,
                headers=headers,
                timeout=2
            )
            
            if response.status_code == 200:
                counts = detection_result.get('counts', {})
                print(f"[{datetime.now().strftime('%H:%M:%S')}] Detections: {dict(counts)} | "
                      f"Congestion: {congestion_data.get('congestion_level', 0)}")
        
        except Exception as e:
            print(f"Error sending detection: {e}")
    
    def _pixel_to_map_coords(self, bbox, frame_width, frame_height):
        """
        Convert pixel bounding-box centre to geographic lat/lng.

        Uses a linear field-of-view model. The same pixel position always maps
        to the same geographic coordinate relative to the camera anchor.
        """
        if not self.location:
            print("[Debug] _pixel_to_map_coords: self.location is None!")
            return None
        
        # Compute bounding-box centre
        center_x = (bbox.get('x1', 0) + bbox.get('x2', 0)) / 2
        center_y = (bbox.get('y1', 0) + bbox.get('y2', 0)) / 2
        
        # Relative offset from frame centre (-0.5 to 0.5)
        rel_x = (center_x / frame_width) - 0.5   # negative = left, positive = right
        rel_y = (center_y / frame_height) - 0.5  # negative = top, positive = bottom
        
        # Approximate camera FOV ~55 m. 1 degree ≈ 111 km, so 55 m ≈ 0.0005 degrees.
        view_range = 0.0005  # ~55 m field of view
        
        # Convert relative position to lat/lng offset
        # Map x → longitude, map y → latitude.
        # Video y is positive downward; latitude is positive northward → negate.
        offset_lng = rel_x * view_range
        offset_lat = -rel_y * view_range  # Negate: video bottom = map south
        
        map_lat = self.location['lat'] + offset_lat
        map_lng = self.location['lng'] + offset_lng
        
        return {
            'lat': map_lat,
            'lng': map_lng
        }
    
    def _draw_detections(self, frame, detection_result):
        """Draw detection bounding boxes on frame"""
        detections = detection_result.get('detections', [])
        
        # Counters
        person_count = 0
        vehicle_count = 0
        
        for det in detections:
            bbox = det.get('bbox', {})
            class_name = det.get('class', 'unknown')
            confidence = det.get('confidence', 0)
            
            x1 = int(bbox.get('x1', 0))
            y1 = int(bbox.get('y1', 0))
            x2 = int(bbox.get('x2', 0))
            y2 = int(bbox.get('y2', 0))
            
            # Validate bounding box
            if x2 <= x1 or y2 <= y1 or x1 < 0 or y1 < 0:
                continue
            
            # Count by class
            if class_name == 'person':
                person_count += 1
            elif class_name in ['car', 'bus', 'truck', 'motorcycle', 'bicycle']:
                vehicle_count += 1
            
            # Colour per class
            colors = {
                'person': (0, 255, 0),      # green
                'car': (255, 0, 0),         # blue
                'bus': (0, 0, 255),         # red
                'truck': (255, 165, 0),     # orange
                'motorcycle': (255, 255, 0), # yellow
                'bicycle': (255, 0, 255)    # magenta
            }
            color = colors.get(class_name, (128, 128, 128))
            
            # Draw bounding box
            cv2.rectangle(frame, (x1, y1), (x2, y2), color, 3)
            
            # Draw label
            label = f"{class_name} {confidence:.2f}"
            label_size, _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.6, 2)
            label_y = max(y1 - 10, label_size[1] + 10)
            
            # Label background
            cv2.rectangle(frame, 
                         (x1, label_y - label_size[1] - 5), 
                         (x1 + label_size[0] + 5, label_y + 5), 
                         color, -1)
            
            # Label text
            cv2.putText(frame, label, (x1 + 2, label_y), 
                       cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 2)
        
        # Stats overlay (top-right)
        if len(detections) > 0:
            stats_text = f"Detected: {len(detections)} objects"
            cv2.putText(frame, stats_text, (frame.shape[1] - 250, 30), 
                       cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 255), 2)
        
        return frame
    
    def _draw_congestion_info(self, frame, congestion_data):
        """Draw congestion info panel on frame"""
        level = congestion_data.get('congestion_level', 0)
        level_text = congestion_data.get('level_text', 'low')
        person_count = congestion_data.get('person_count', 0)
        vehicle_count = congestion_data.get('vehicle_count', 0)
        
        # Info panel background
        panel_height = 120
        cv2.rectangle(frame, (10, 10), (300, panel_height), (0, 0, 0), -1)
        cv2.rectangle(frame, (10, 10), (300, panel_height), (255, 255, 255), 2)
        
        # Congestion level colour
        colors = {
            'low': (0, 255, 0),      # green
            'medium': (0, 255, 255), # yellow
            'high': (0, 165, 255),   # orange
            'critical': (0, 0, 255)  # red
        }
        color = colors.get(level_text, (255, 255, 255))
        
        # Draw text lines
        y_offset = 30
        cv2.putText(frame, f"Congestion: {level}% ({level_text.upper()})", 
                   (15, y_offset), cv2.FONT_HERSHEY_SIMPLEX, 0.6, color, 2)
        
        y_offset += 25
        cv2.putText(frame, f"Persons: {person_count}", 
                   (15, y_offset), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1)
        
        y_offset += 20
        cv2.putText(frame, f"Vehicles: {vehicle_count}", 
                   (15, y_offset), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1)
        
        y_offset += 20
        cv2.putText(frame, f"Location: {self.location['lat']:.4f}, {self.location['lng']:.4f}", 
                   (15, y_offset), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (200, 200, 200), 1)
        
        # Congestion progress bar
        bar_x = 15
        bar_y = panel_height - 20
        bar_width = 270
        bar_height = 10
        
        # Bar background
        cv2.rectangle(frame, (bar_x, bar_y), (bar_x + bar_width, bar_y + bar_height), 
                     (50, 50, 50), -1)
        
        # Bar fill
        progress_width = int(bar_width * (level / 100))
        cv2.rectangle(frame, (bar_x, bar_y), (bar_x + progress_width, bar_y + bar_height), 
                     color, -1)
        
        return frame
    
    def stop(self):
        """Stop processing and release resources"""
        self.is_running = False
        if hasattr(self, 'cap'):
            self.cap.release()
        if not self.headless:
            try:
                cv2.destroyWindow(self.window_name)
            except Exception:
                pass
        print(f"Camera {self.camera_id} stopped")


def main():
    """Entry point"""
    if len(sys.argv) < 5:
        print("Usage: python video_stream_handler.py <source> <camera_id> <lat> <lng> [--no-detection]")
        print("\nExamples:")
        print("  # Process video file")
        print("  python video_stream_handler.py test_video.mp4 1 22.3193 114.1694")
        print("\n  # Use webcam")
        print("  python video_stream_handler.py 0 1 22.3193 114.1694")
        print("\n  # Disable detection")
        print("  python video_stream_handler.py test_video.mp4 1 22.3193 114.1694 --no-detection")
        sys.exit(1)
    
    source = sys.argv[1]
    camera_id = int(sys.argv[2])
    lat = float(sys.argv[3].replace(',', '').strip())
    lng = float(sys.argv[4].replace(',', '').strip())
    enable_detection = '--no-detection' not in sys.argv
    
    # Convert to int for webcam index
    if source.isdigit():
        source = int(source)
    
    location = {'lat': lat, 'lng': lng}
    
    handler = VideoStreamHandler(source, camera_id, location, enable_detection)
    handler.start()


if __name__ == '__main__':
    main()
