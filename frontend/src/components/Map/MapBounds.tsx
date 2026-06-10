import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';

interface MapBoundsProps {
  bounds: L.LatLngBounds | null;
  padding?: [number, number]; // [topBottom, leftRight] in pixels
}

const MapBounds: React.FC<MapBoundsProps> = ({ bounds, padding = [20, 20] }) => {
  const map = useMap();

  useEffect(() => {
    if (bounds) {
      map.fitBounds(bounds, {
        padding: padding,
        maxZoom: 18,
      });
    }
  }, [bounds, map, padding]);

  return null;
};

export default MapBounds;
