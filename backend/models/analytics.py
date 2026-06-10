import numpy as np
from collections import defaultdict
from datetime import datetime, timedelta

class CongestionAnalyzer:
    """Congestion level analyser"""
    
    def __init__(self):
        self.detection_history = defaultdict(list)  # location -> [detections]
        self.congestion_threshold = {
            'low': 20,      # <20 objects
            'medium': 50,   # 20-50 objects
            'high': 100,    # 50-100 objects
            'critical': 100 # >100 objects
        }
    
    def analyze_congestion(self, detection_result, location=None):
        """
        Analyse congestion level from a detection result.

        Args:
            detection_result: output dict from YOLODetector.detect()
            location: geographic position {lat, lng}

        Returns:
            dict with congestion_level, level_text, person_count, vehicle_count
        """
        if not detection_result:
            return None
        
        counts = detection_result.get('counts', {})
        
        # Sum person and vehicle counts, handling class name variants
        person_count = (
            counts.get('person', 0) + 
            counts.get('people', 0)  # class name variant
        )
        vehicle_count = (
            counts.get('car', 0) + 
            counts.get('bus', 0) + 
            counts.get('truck', 0) +
            counts.get('motorcycle', 0) +
            counts.get('bicycle', 0) +
            counts.get('automobile', 0) +  # class name variant
            counts.get('vehicle', 0)  # class name variant
        )
        
        # Compute weighted congestion score (0-100)
        person_weight = 0.7
        vehicle_weight = 1.5
        
        weighted_count = person_count * person_weight + vehicle_count * vehicle_weight
        
        # Normalise to 0-100
        congestion_level = min(100, int(weighted_count))
        
        # Classify congestion level
        if congestion_level < 20:
            level_text = 'low'
            color = 'green'
        elif congestion_level < 50:
            level_text = 'medium'
            color = 'yellow'
        elif congestion_level < 80:
            level_text = 'high'
            color = 'orange'
        else:
            level_text = 'critical'
            color = 'red'
        
        result = {
            'person_count': person_count,
            'vehicle_count': vehicle_count,
            'congestion_level': congestion_level,
            'level_text': level_text,
            'color': color,
            'timestamp': datetime.utcnow().isoformat(),
            'location': location
        }
        
        # Append to history
        if location:
            location_key = f"{location.get('lat', 0):.4f},{location.get('lng', 0):.4f}"
            self.detection_history[location_key].append({
                'congestion_level': congestion_level,
                'timestamp': datetime.utcnow()
            })
            
            # Keep only last 10 minutes
            self._clean_old_history()
        
        return result
    
    def _clean_old_history(self, minutes=10):
        """Remove history entries older than the given minutes threshold"""
        threshold = datetime.utcnow() - timedelta(minutes=minutes)
        
        for location_key in list(self.detection_history.keys()):
            self.detection_history[location_key] = [
                entry for entry in self.detection_history[location_key]
                if entry['timestamp'] > threshold
            ]
            
            # Remove location key if no entries remain
            if not self.detection_history[location_key]:
                del self.detection_history[location_key]
    
    def get_heatmap_data(self):
        """
        Return heatmap data points from detection history.

        Returns:
            list of dicts with lat, lng, intensity, congestion_level
        """
        heatmap_points = []
        
        for location_key, history in self.detection_history.items():
            if not history:
                continue
            
            # Compute average congestion for this location
            avg_congestion = np.mean([entry['congestion_level'] for entry in history])
            
            # Parse location key
            lat_str, lng_str = location_key.split(',')
            lat = float(lat_str)
            lng = float(lng_str)
            
            heatmap_points.append({
                'lat': lat,
                'lng': lng,
                'intensity': avg_congestion / 100.0,  # Normalise to 0-1
                'congestion_level': int(avg_congestion)
            })
        
        return heatmap_points
    
    def should_alert(self, congestion_level, threshold=80):
        """
        Return True if congestion_level exceeds the alert threshold.
        """
        return congestion_level >= threshold

class TrafficAnalyzer:
    """Traffic flow analyser"""
    
    @staticmethod
    def calculate_traffic_flow(detections, frame_time_delta=1.0):
        """
        Estimate traffic flow rate from a list of detections.

        Args:
            detections: list of detection dicts
            frame_time_delta: time between frames in seconds

        Returns:
            dict with vehicle_count, flow_rate, timestamp
        """
        # Simplified single-frame estimate; cross-frame tracking needed for accuracy
        vehicle_count = sum(1 for d in detections if d['class'] in ['car', 'bus', 'truck'])
        
        # Estimate flow rate (vehicles/minute)
        flow_rate = (vehicle_count / frame_time_delta) * 60
        
        return {
            'vehicle_count': vehicle_count,
            'flow_rate': flow_rate,
            'timestamp': datetime.utcnow().isoformat()
        }
    
    @staticmethod
    def detect_anomalies(current_data, historical_avg, threshold=2.0):
        """
        Return True if current_data deviates from historical_avg by more than threshold times.
        """
        if historical_avg == 0:
            return False
        
        deviation = abs(current_data - historical_avg) / historical_avg
        return deviation > threshold
