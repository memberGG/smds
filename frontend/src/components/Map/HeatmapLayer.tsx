import { useEffect } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet.heat';
import type { HeatmapPoint } from '../../types';

interface HeatmapLayerProps {
  data: HeatmapPoint[];
}

const HeatmapLayer: React.FC<HeatmapLayerProps> = ({ data }) => {
  const map = useMap();

  useEffect(() => {
    if (!data || data.length === 0) return;

    // Convert to [lat, lng, intensity] format required by leaflet.heat
    const heatmapData: [number, number, number][] = data.map((point) => [
      point.lat,
      point.lng,
      point.intensity,
    ]);

    // Create heatmap layer
    const heatLayer = (L as any).heatLayer(heatmapData, {
      radius: 25,
      blur: 15,
      maxZoom: 17,
      max: 1.0,
      gradient: {
        0.0: 'green',
        0.3: 'yellow',
        0.6: 'orange',
        1.0: 'red',
      },
    });

    // Add to map
    heatLayer.addTo(map);

    // Cleanup function
    return () => {
      map.removeLayer(heatLayer);
    };
  }, [map, data]);

  return null;
};

export default HeatmapLayer;
