import React, { useState, useEffect, useRef, useCallback } from 'react';
import './LiveFeed.css';

const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5001';

interface ActiveCamera {
  camera_id: number;
  age_seconds: number;
}

interface LiveFeedProps {
  onClose: () => void;
}

const LiveFeed: React.FC<LiveFeedProps> = ({ onClose }) => {
  const [cameras, setCameras] = useState<ActiveCamera[]>([]);
  const [selectedCamera, setSelectedCamera] = useState<number>(1);
  const [isOnline, setIsOnline] = useState(false);
  const [manualCamId, setManualCamId] = useState('1');
  const imgRef = useRef<HTMLImageElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const streamUrl = useCallback(
    (camId: number) => `${API_BASE}/api/video/stream/${camId}`,
    []
  );

  // Poll active cameras every 5s
  useEffect(() => {
    const fetchCameras = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/video/active_cameras`);
        if (res.ok) {
          const data = await res.json();
          setCameras(data.cameras || []);
          setIsOnline(data.cameras && data.cameras.length > 0);
        }
      } catch {
        setIsOnline(false);
      }
    };
    fetchCameras();
    pollRef.current = setInterval(fetchCameras, 5000);
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  const handleCameraSelect = (camId: number) => {
    setSelectedCamera(camId);
    setManualCamId(String(camId));
    if (imgRef.current) {
      // Force img reload with fresh stream URL
      imgRef.current.src = '';
      setTimeout(() => {
        if (imgRef.current) imgRef.current.src = streamUrl(camId);
      }, 50);
    }
  };

  const handleManualConnect = () => {
    const id = parseInt(manualCamId, 10);
    if (!isNaN(id) && id > 0) handleCameraSelect(id);
  };

  // Close on Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="livefeed-overlay" onClick={onClose}>
      <div className="livefeed-modal" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="livefeed-header">
          <div className="livefeed-title-row">
            <span className={`livefeed-dot ${isOnline ? 'dot-live' : 'dot-offline'}`} />
            <h2 className="livefeed-title">
              {isOnline ? 'Live YOLO Monitor' : 'Live YOLO Monitor — Waiting for feed…'}
            </h2>
          </div>
          <button className="livefeed-close" onClick={onClose} title="Close (Esc)">✕</button>
        </div>

        {/* Camera selector tabs */}
        <div className="livefeed-tabs">
          {cameras.length > 0 ? (
            cameras.map(c => (
              <button
                key={c.camera_id}
                className={`livefeed-tab ${selectedCamera === c.camera_id ? 'active' : ''}`}
                onClick={() => handleCameraSelect(c.camera_id)}
              >
                Camera {c.camera_id}
                <span className="livefeed-tab-age">{c.age_seconds}s ago</span>
              </button>
            ))
          ) : (
            <span className="livefeed-no-camera">No active cameras detected</span>
          )}
          {/* Manual camera input */}
          <div className="livefeed-manual">
            <input
              type="number"
              min={1}
              value={manualCamId}
              onChange={e => setManualCamId(e.target.value)}
              placeholder="Camera ID"
              className="livefeed-manual-input"
            />
            <button className="livefeed-manual-btn" onClick={handleManualConnect}>
              Connect
            </button>
          </div>
        </div>

        {/* Video stream */}
        <div className="livefeed-viewport">
          {isOnline || cameras.length === 0 ? (
            <img
              ref={imgRef}
              src={streamUrl(selectedCamera)}
              alt={`Camera ${selectedCamera} live feed`}
              className="livefeed-img"
              onError={() => setIsOnline(false)}
              onLoad={() => setIsOnline(true)}
            />
          ) : null}
          {!isOnline && (
            <div className="livefeed-placeholder">
              <div className="livefeed-placeholder-icon">📷</div>
              <p>No video feed</p>
              <p className="livefeed-placeholder-sub">
                Run <code>video_stream_handler.py</code> in the backend to start streaming
              </p>
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="livefeed-footer">
          <span>Stream: Camera {selectedCamera}</span>
          <span>{isOnline ? '🟢 Live' : '🔴 Offline'}</span>
          <span>YOLO detection overlay active when running</span>
        </div>
      </div>
    </div>
  );
};

export default LiveFeed;
