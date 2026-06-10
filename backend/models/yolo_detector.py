import cv2
import numpy as np
import torch
from ultralytics import YOLO
import threading
import time

# PyTorch 2.6+ defaults to weights_only=True, which breaks loading Ultralytics .pt checkpoints.
# Temporarily use weights_only=False when loading the model (trusted source).
def _patch_torch_load_for_yolo():
    _original_load = torch.load
    def _load(*args, **kwargs):
        kwargs.setdefault('weights_only', False)
        return _original_load(*args, **kwargs)
    return _load

class YOLODetector:
    """YOLOv8 object detector wrapper"""
    
    def __init__(self, model_path='yolov8n.pt', confidence=0.5):
        """
        Initialise YOLOv8 detector.

        Args:
            model_path: path to .pt weights file
            confidence: detection confidence threshold
        """
        self.model_path = model_path
        self.confidence = confidence
        self.model = None
        self._load_model()
        
        # Target COCO class IDs (YOLOv8 uses 80 COCO classes)
        self.target_classes = {
            'person': 0,
            'bicycle': 1,
            'car': 2,
            'motorcycle': 3,
            'airplane': 4,
            'bus': 5,
            'train': 6,
            'truck': 7,
            'boat': 8,
        }
        
        # Vehicle classes for counting
        self.vehicle_classes = ['car', 'bus', 'truck', 'motorcycle', 'bicycle']
        
        # COCO class name mapping
        self.class_name_mapping = {
            'person': 'person',
            'bicycle': 'bicycle',
            'car': 'car',
            'motorcycle': 'motorcycle',
            'airplane': 'airplane',
            'bus': 'bus',
            'train': 'train',
            'truck': 'truck',
            'boat': 'boat',
        }
    
    def _load_model(self):
        """Load YOLO model weights"""
        try:
            # PyTorch 2.6+ requires weights_only=False to load Ultralytics checkpoints
            patched_load = _patch_torch_load_for_yolo()
            original_load = torch.load
            torch.load = patched_load
            try:
                self.model = YOLO(self.model_path)
                print(f"YOLO model loaded: {self.model_path}")
            finally:
                torch.load = original_load
        except Exception as e:
            print(f"Error loading YOLO model: {e}")
            self.model = None
    
    def detect(self, frame):
        """
        Run detection on a video frame.

        Args:
            frame: OpenCV image (numpy ndarray)

        Returns:
            dict with keys: detections, counts, total
        """
        if self.model is None:
            return None
        
        try:
            # Use 640 for speed; try 1280 for small overhead targets (slower)
            h, w = frame.shape[:2]
            imgsz = 640
            
            # Person-only tracking with ByteTrack; persist=True keeps IDs across frames
            results = self.model.track(
                frame,
                conf=self.confidence,
                verbose=False,
                imgsz=imgsz,
                max_det=300,
                agnostic_nms=False,
                iou=0.45,
                classes=[0],  # 0 = person only
                persist=True,  # Maintain track IDs across frames
                tracker='bytetrack.yaml',  # or 'botsort.yaml'
            )
            
            detections = []
            all_classes_found = set()
            all_detections_raw = []
            
            for result in results:
                boxes = result.boxes
                if boxes is None or len(boxes) == 0:
                    continue
                # Track ID (None if not available)
                ids = boxes.id
                for i, box in enumerate(boxes):
                    cls_id = int(box.cls[0])
                    conf = float(box.conf[0])
                    x1, y1, x2, y2 = box.xyxy[0].tolist()
                    class_name = result.names[cls_id]
                    all_classes_found.add(class_name)
                    all_detections_raw.append({'class': class_name, 'conf': conf})
                    try:
                        track_id = int(ids[i].item()) if ids is not None and i < len(ids) else None
                    except (AttributeError, TypeError, IndexError):
                        track_id = None
                    
                    if class_name == 'person':
                        detections.append({
                            'class': class_name,
                            'class_id': cls_id,
                            'confidence': conf,
                            'track_id': track_id,  # Stable track ID across frames
                            'bbox': {
                                'x1': int(x1),
                                'y1': int(y1),
                                'x2': int(x2),
                                'y2': int(y2)
                            }
                        })
            
            # Count detections by class
            counts = self._count_detections(detections)
            
            # Debug: person count
            if len(detections) > 0:
                print(f"  [Debug] Person count: {len(detections)}")
            
            return {
                'detections': detections,
                'counts': counts,
                'total': len(detections),
                'all_classes': list(all_classes_found),  # for debug
                'raw_count': len(all_detections_raw)  # raw detection count before filtering
            }
        
        except Exception as e:
            print(f"Detection error: {e}")
            import traceback
            traceback.print_exc()
            return None
    
    def detect_and_draw(self, frame):
        """
        Detect objects and draw bounding boxes on the frame.

        Args:
            frame: OpenCV image

        Returns:
            tuple: (detection_result, annotated_frame)
        """
        detection_result = self.detect(frame)
        
        if detection_result is None:
            return None, frame
        
        # Draw detection boxes
        annotated_frame = frame.copy()
        for det in detection_result['detections']:
            bbox = det['bbox']
            class_name = det['class']
            conf = det['confidence']
            
            # Draw bounding box
            color = self._get_color_for_class(class_name)
            cv2.rectangle(
                annotated_frame,
                (bbox['x1'], bbox['y1']),
                (bbox['x2'], bbox['y2']),
                color,
                2
            )
            
            # Add label
            label = f"{class_name} {conf:.2f}"
            cv2.putText(
                annotated_frame,
                label,
                (bbox['x1'], bbox['y1'] - 10),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.5,
                color,
                2
            )
        
        # Add stats overlay
        y_offset = 30
        for class_name, count in detection_result['counts'].items():
            text = f"{class_name}: {count}"
            cv2.putText(
                annotated_frame,
                text,
                (10, y_offset),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.7,
                (255, 255, 255),
                2
            )
            y_offset += 30
        
        return detection_result, annotated_frame
    
    def _count_detections(self, detections):
        """Count detections per class"""
        counts = {}
        for det in detections:
            class_name = det['class']
            # Normalise class name variants
            if class_name in ['person', 'people']:
                class_name = 'person'
            elif class_name in ['car', 'automobile']:
                class_name = 'car'
            elif class_name in ['truck', 'lorry']:
                class_name = 'truck'
            elif class_name in ['motorcycle', 'motorbike']:
                class_name = 'motorcycle'
            elif class_name in ['bicycle', 'bike']:
                class_name = 'bicycle'
            
            if class_name in counts:
                counts[class_name] += 1
            else:
                counts[class_name] = 1
        return counts
    
    def _get_color_for_class(self, class_name):
        """Return BGR colour for a given class name"""
        colors = {
            'person': (0, 255, 0),      # green
            'car': (255, 0, 0),         # blue
            'bus': (0, 0, 255),         # red
            'truck': (255, 165, 0),     # orange
            'motorcycle': (255, 255, 0), # yellow
            'bicycle': (255, 0, 255)    # magenta
        }
        return colors.get(class_name, (128, 128, 128))  # default grey

class DetectionService:
    """Detection service for real-time stream processing"""
    
    def __init__(self, detector):
        self.detector = detector
        self.is_running = False
        self.detection_threads = {}
    
    def start_detection(self, camera_id, stream_processor, callback=None):
        """
        Start detection for a specific camera stream.

        Args:
            camera_id: unique camera ID
            stream_processor: VideoStreamProcessor instance
            callback: optional callback for detection results
        """
        if camera_id in self.detection_threads:
            return
        
        thread = threading.Thread(
            target=self._detection_loop,
            args=(camera_id, stream_processor, callback),
            daemon=True
        )
        thread.start()
        self.detection_threads[camera_id] = thread
    
    def _detection_loop(self, camera_id, stream_processor, callback):
        """Detection loop"""
        while stream_processor.is_active():
            frame = stream_processor.get_frame_from_queue(timeout=1)
            
            if frame is not None:
                # Run detection
                result = self.detector.detect(frame)
                
                if result and callback:
                    callback(camera_id, result)
            
            time.sleep(0.1)  # throttle detection rate
    
    def stop_detection(self, camera_id):
        """Stop detection for a specific camera"""
        if camera_id in self.detection_threads:
            del self.detection_threads[camera_id]
    
    def stop_all(self):
        """Stop all detection threads"""
        self.detection_threads.clear()
