import React, { useState, useEffect, useCallback } from 'react';
import { MapContainer, TileLayer, useMapEvents, Marker } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useWebSocket } from '../../services/websocket';
import { apiService } from '../../services/api';
import type { Staff, Task, HeatmapPoint } from '../../types';
import HeatmapLayer from './HeatmapLayer';
import TaskMarkers from './TaskMarkers';
import StaffMarkers from './StaffMarkers';
import DetectionMarkers from './DetectionMarkers';
import CameraArea from './CameraArea';
// MapBounds intentionally removed — auto-flyTo caused map fighting between cameras
import DispatchModal from '../Dispatch/DispatchModal';
import type { DetectionObject } from '../../types';
import './MapView.css';

// Fix Leaflet icon issue
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: require('leaflet/dist/images/marker-icon-2x.png'),
  iconUrl: require('leaflet/dist/images/marker-icon.png'),
  shadowUrl: require('leaflet/dist/images/marker-shadow.png'),
});

interface MapViewProps {
  center?: [number, number];
  zoom?: number;
}

// Per-camera display state
interface CameraState {
  location: { lat: number; lng: number };
  personCount: number;
  vehicleCount: number;
}

const MapClickHandler: React.FC<{
  onMapClick: (latlng: { lat: number; lng: number }) => void;
}> = ({ onMapClick }) => {
  useMapEvents({
    click: (e) => {
      onMapClick(e.latlng);
    },
  });
  return null;
};

const MapView: React.FC<MapViewProps> = ({
  center = [22.3060, 114.2510], // default to detection area; user can pan freely
  zoom = 17,
}) => {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [heatmapData, setHeatmapData] = useState<HeatmapPoint[]>([]);
  const [detectionObjects, setDetectionObjects] = useState<DetectionObject[]>([]);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [showDetections, setShowDetections] = useState(true);
  const [dispatchModalOpen, setDispatchModalOpen] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState<{ lat: number; lng: number } | null>(null);

  // Per-camera state — keyed by camera_id; map never auto-flies when this updates
  const [cameraStates, setCameraStates] = useState<Record<number, CameraState>>({});
  const [cameraShape, setCameraShape] = useState<'circle' | 'rectangle'>('circle');
  
  const { on, off } = useWebSocket();

  // Load initial data
  useEffect(() => {
    loadInitialData();
  }, []);

  // Periodically update heatmap data
  useEffect(() => {
    const interval = setInterval(() => {
      loadHeatmapData();
    }, 30000); // Update every 30 seconds

    return () => clearInterval(interval);
  }, []);

  // Clean up old detection objects (remove if older than 5 seconds)
  useEffect(() => {
    const cleanupInterval = setInterval(() => {
      setDetectionObjects((prev) => {
        const now = Date.now();
        const maxAge = 5000; // 5 seconds
        return prev.filter((obj: any) => {
          const age = now - (obj._timestamp || 0);
          return age < maxAge;
        });
      });
    }, 1000); // Check every second

    return () => clearInterval(cleanupInterval);
  }, []);

  // Listen to WebSocket events
  useEffect(() => {
    // Staff location update
    const handleStaffUpdate = (data: Staff) => {
      setStaff((prev) =>
        prev.map((s) => (s.id === data.id ? data : s))
      );
    };

    // Task dispatch
    const handleTaskDispatched = (data: Task) => {
      setTasks((prev) => [data, ...prev]);
    };

    // Detection update - update heatmap and detection objects
    const handleDetectionUpdate = (data: any) => {
      const camId: number = data.camera_id ?? 1;

      // Update per-camera state — does NOT trigger any map pan/zoom
      if (data.location) {
        setCameraStates(prev => ({
          ...prev,
          [camId]: {
            location: data.location,
            personCount: data.detections?.person || 0,
            vehicleCount:
              (data.detections?.car || 0) +
              (data.detections?.bus || 0) +
              (data.detections?.truck || 0) +
              (data.detections?.motorcycle || 0),
          },
        }));
      }

      // Update heatmap based on detection object positions
      if (data.detection_objects && Array.isArray(data.detection_objects) && data.detection_objects.length > 0) {
        // Create heatmap points from each detected object's location
        const newHeatmapPoints = data.detection_objects.map((obj: any) => ({
          lat: obj.location.lat,
          lng: obj.location.lng,
          intensity: obj.confidence,  // Use confidence as intensity
          congestion_level: data.congestion?.congestion_level || 0,
          avg_person_count: data.congestion?.person_count || 0,
          avg_vehicle_count: data.congestion?.vehicle_count || 0,
        }));
        
        setHeatmapData((prev) => {
          // Remove old heatmap points from same camera and add new ones
          const cameraPrefix = `cam_${data.camera_id}_`;
          const filtered = prev.filter(p => {
            // Keep points that don't belong to this camera's detection area
            const isNearNewPoints = newHeatmapPoints.some((np: any) => 
              Math.abs(p.lat - np.lat) < 0.001 && Math.abs(p.lng - np.lng) < 0.001
            );
            return !isNearNewPoints;
          });
          // Limit to most recent 50 heatmap points to prevent memory issues
          const combined = [...filtered, ...newHeatmapPoints];
          return combined.slice(-50);
        });
      } else if (data.congestion && data.location) {
        // Fallback: use camera location if no detection objects
        const newPoint = {
          lat: data.location.lat,
          lng: data.location.lng,
          intensity: data.congestion.congestion_level / 100,
          congestion_level: data.congestion.congestion_level,
          avg_person_count: data.congestion.person_count,
          avg_vehicle_count: data.congestion.vehicle_count,
        };
        
        setHeatmapData((prev) => {
          const filtered = prev.filter(
            p => !(Math.abs(p.lat - newPoint.lat) < 0.0001 && 
                   Math.abs(p.lng - newPoint.lng) < 0.0001)
          );
          return [...filtered, newPoint].slice(-50);
        });
      }
      
      // Update detection objects (vehicles and people)
      if (data.detection_objects && Array.isArray(data.detection_objects)) {
        console.log('Updating detection objects, count:', data.detection_objects.length);
        // Update per-camera detection state
        setDetectionObjects((prev) => {
          // Remove stale detections from this camera, keep other cameras intact
          const filtered = prev.filter(
            obj => !obj.id.startsWith(`${data.camera_id}_`)
          );
          // Add new detections with timestamps for later cleanup
          const newObjects = data.detection_objects.map((obj: DetectionObject) => ({
            ...obj,
            _timestamp: Date.now()  // timestamp for expiry cleanup
          }));
          console.log('New detection objects state:', [...filtered, ...newObjects].length);
          return [...filtered, ...newObjects];
        });
      } else {
        console.log('No detection_objects in data');
      }
    };

    on('staff_location_update', handleStaffUpdate);
    on('task_dispatched', handleTaskDispatched);
    on('detection_update', handleDetectionUpdate);

    return () => {
      off('staff_location_update', handleStaffUpdate);
      off('task_dispatched', handleTaskDispatched);
      off('detection_update', handleDetectionUpdate);
    };
  }, [on, off]);

  const [loading, setLoading] = useState(false);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      const [staffData, tasksData, heatmapData] = await Promise.all([
        apiService.getAllStaff(),
        apiService.getAllTasks(),
        apiService.getCongestionData(10),
      ]);
      
      setStaff(staffData);
      // Show all tasks on map, but completed/cancelled ones with lower opacity
      setTasks(tasksData);
      setHeatmapData(heatmapData);
    } catch (error) {
      console.error('Error loading initial data:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadHeatmapData = async () => {
    try {
      const data = await apiService.getCongestionData(10);
      setHeatmapData(data);
    } catch (error) {
      console.error('Error loading heatmap data:', error);
    }
  };

  const handleMapClick = useCallback((latlng: { lat: number; lng: number }) => {
    setSelectedLocation(latlng);
    setDispatchModalOpen(true);
  }, []);

  const handleDispatchSuccess = () => {
    setDispatchModalOpen(false);
    setSelectedLocation(null);
    loadInitialData(); // Reload data
  };

  return (
    <div className="map-view">
      <div className="map-controls">
        <button
          className={`map-control-btn ${showHeatmap ? 'active' : ''}`}
          onClick={() => setShowHeatmap(!showHeatmap)}
          title="Toggle Heatmap"
        >
          Heatmap
        </button>
        <button
          className={`map-control-btn ${showDetections ? 'active' : ''}`}
          onClick={() => setShowDetections(!showDetections)}
          title="Toggle Real-time Detections"
        >
          Detections
        </button>
        <button
          className={`map-control-btn ${cameraShape === 'circle' ? 'active' : ''}`}
          onClick={() => setCameraShape(cameraShape === 'circle' ? 'rectangle' : 'circle')}
          title="Toggle Camera Area Shape"
        >
          {cameraShape === 'circle' ? '○' : '□'}
        </button>
        <button
          className="map-control-btn"
          onClick={loadInitialData}
          title="Refresh Data"
        >
          Refresh
        </button>
      </div>

      <MapContainer
        center={center}
        zoom={zoom}
        style={{ height: '100%', width: '100%' }}
        zoomControl={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <MapClickHandler onMapClick={handleMapClick} />

        {/* Render one CameraArea + count label per active camera — no auto pan */}
        {Object.entries(cameraStates).map(([camIdStr, cam]) => {
          const camId = Number(camIdStr);
          const camDetections = detectionObjects.filter(obj =>
            obj.id.startsWith(`${camId}_`)
          );
          const labelLat = cam.location.lat + 0.0002;
          const labelLng = cam.location.lng + 0.0002;
          return (
            <React.Fragment key={camId}>
              <CameraArea
                location={cam.location}
                personCount={cam.personCount}
                vehicleCount={cam.vehicleCount}
                detectionObjects={camDetections}
                shape={cameraShape}
              />
              {(cam.personCount > 0 || cam.vehicleCount > 0) && (
                <Marker
                  position={[labelLat, labelLng]}
                  icon={L.divIcon({
                    html: `
                      <div style="
                        background: rgba(59,130,246,0.85);
                        color: white;
                        padding: 3px 7px;
                        border-radius: 4px;
                        font-size: 12px;
                        font-weight: 700;
                        box-shadow: 0 1px 4px rgba(0,0,0,0.25);
                        border: 1px solid white;
                        white-space: nowrap;
                        font-family: -apple-system, BlinkMacSystemFont, sans-serif;
                      ">
                        Cam ${camId} &nbsp;👤 ${cam.personCount}
                      </div>
                    `,
                    className: 'camera-count-label',
                    iconSize: [90, 24],
                    iconAnchor: [45, 24],
                  })}
                />
              )}
            </React.Fragment>
          );
        })}

        {/* Heatmap layer */}
        {showHeatmap && <HeatmapLayer data={heatmapData} />}

        {/* Real-time detection markers (vehicles and people) */}
        {showDetections && <DetectionMarkers objects={detectionObjects} />}

        {/* Staff markers */}
        <StaffMarkers staff={staff} />

        {/* Task markers */}
        <TaskMarkers tasks={tasks} onTaskUpdate={loadInitialData} />
      </MapContainer>

      {/* Dispatch modal */}
      {dispatchModalOpen && selectedLocation && (
        <DispatchModal
          location={selectedLocation}
          onClose={() => setDispatchModalOpen(false)}
          onSuccess={handleDispatchSuccess}
        />
      )}
    </div>
  );
};

export default MapView;
