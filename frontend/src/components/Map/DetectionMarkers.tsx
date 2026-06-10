import React from 'react';
import { Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import type { DetectionObject } from '../../types';

interface DetectionMarkersProps {
  objects: DetectionObject[];
}

// Create small dot markers
const createDetectionIcon = (classType: string, confidence: number) => {
  // Choose colour by class
  const colors: { [key: string]: string } = {
    person: '#4caf50',      // green
    car: '#2196f3',         // blue
    bus: '#f44336',         // red
    truck: '#ff9800',       // orange
    motorcycle: '#ffeb3b',  // yellow
    bicycle: '#e91e63'      // magenta
  };
  
  const color = colors[classType] || '#9e9e9e';
  
  // Use small fixed-size dots (4-6px), not scaled by confidence
  const size = 5;
  
  // Create small dot marker
  const iconHtml = `
    <div style="
      width: ${size}px;
      height: ${size}px;
      background-color: ${color};
      border: 1px solid white;
      border-radius: 50%;
      box-shadow: 0 1px 2px rgba(0,0,0,0.3);
    "></div>
  `;
  
  return L.divIcon({
    html: iconHtml,
    className: 'detection-marker',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
};

const DetectionMarkers: React.FC<DetectionMarkersProps> = ({ objects }) => {
  if (!objects || objects.length === 0) {
    return null;
  }

  return (
    <>
      {objects.map((obj, index) => {
        if (!obj.location) return null;

        const icon = createDetectionIcon(obj.class, obj.confidence);

        return (
          <Marker
            key={obj.id || `detection-${index}-${obj.class}`}
            position={[obj.location.lat, obj.location.lng]}
            icon={icon}
          >
            <Popup>
              <div style={{ minWidth: '120px' }}>
                <h3 style={{ margin: '0 0 8px 0', fontSize: '14px', textTransform: 'capitalize' }}>
                  {obj.class}
                </h3>
                <p style={{ margin: '4px 0', fontSize: '12px' }}>
                  <strong>Confidence:</strong> {(obj.confidence * 100).toFixed(1)}%
                </p>
                <p style={{ margin: '4px 0', fontSize: '11px', color: '#666' }}>
                  {obj.location.lat.toFixed(6)}, {obj.location.lng.toFixed(6)}
                </p>
              </div>
            </Popup>
          </Marker>
        );
      })}
    </>
  );
};

export default DetectionMarkers;
