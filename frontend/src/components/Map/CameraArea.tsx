import React from 'react';
import { Circle, Rectangle, useMap } from 'react-leaflet';
import L from 'leaflet';

interface CameraAreaProps {
  location: { lat: number; lng: number };
  personCount: number;
  vehicleCount: number;
  detectionObjects?: Array<{ location: { lat: number; lng: number } }>;
  shape?: 'circle' | 'rectangle';
}

const CameraArea: React.FC<CameraAreaProps> = ({
  location,
  personCount,
  vehicleCount,
  detectionObjects = [],
  shape = 'circle',
}) => {
  const map = useMap();

  // Calculate monitoring radius from detection object positions
  const calculateRadius = () => {
    if (detectionObjects.length === 0) {
      return 0.0003; // default ~33 metres
    }

    // Find the furthest detection object
    let maxDistance = 0;
    detectionObjects.forEach((obj) => {
      const distance = Math.sqrt(
        Math.pow(obj.location.lat - location.lat, 2) +
        Math.pow(obj.location.lng - location.lng, 2)
      );
      if (distance > maxDistance) {
        maxDistance = distance;
      }
    });

    // Add padding
    return Math.max(maxDistance * 1.3, 0.0002);
  };

  const radius = calculateRadius();

  // Circular zone overlay
  if (shape === 'circle') {
    return (
      <>
        <Circle
          center={[location.lat, location.lng]}
          radius={radius * 111000} // convert to metres
          pathOptions={{
            color: '#3b82f6',
            fillColor: '#3b82f6',
            fillOpacity: 0.15,
            weight: 2,
            dashArray: '5, 5',
          }}
        />
        <Circle
          center={[location.lat, location.lng]}
          radius={radius * 111000}
          pathOptions={{
            color: '#3b82f6',
            fillColor: 'transparent',
            fillOpacity: 0,
            weight: 1,
          }}
        />
      </>
    );
  }

  // Rectangular zone overlay
  const halfSize = radius;
  const bounds: [[number, number], [number, number]] = [
    [location.lat - halfSize, location.lng - halfSize],
    [location.lat + halfSize, location.lng + halfSize],
  ];

  return (
    <>
      <Rectangle
        bounds={bounds}
        pathOptions={{
          color: '#3b82f6',
          fillColor: '#3b82f6',
          fillOpacity: 0.15,
          weight: 2,
          dashArray: '5, 5',
        }}
      />
      <Rectangle
        bounds={bounds}
        pathOptions={{
          color: '#3b82f6',
          fillColor: 'transparent',
          fillOpacity: 0,
          weight: 1,
        }}
      />
    </>
  );
};

export default CameraArea;
