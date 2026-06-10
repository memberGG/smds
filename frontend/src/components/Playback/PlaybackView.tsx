import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import './PlaybackView.css';
import apiService from '../../services/api';

interface VideoRecording {
  id: number;
  camera_id: number;
  camera_name: string;
  start_time: string;
  end_time: string;
  duration: number; // in seconds
  file_path?: string;
  thumbnail?: string;
}

interface Camera {
  id: number;
  name: string;
  location?: {
    lat: number;
    lng: number;
  };
}

const PlaybackView: React.FC = () => {
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [selectedTime, setSelectedTime] = useState<string>('00:00');
  const [selectedCamera, setSelectedCamera] = useState<number | null>(null);
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [recordings, setRecordings] = useState<VideoRecording[]>([]);
  const [selectedRecording, setSelectedRecording] = useState<VideoRecording | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [camerasLoading, setCamerasLoading] = useState<boolean>(true);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Load cameras on mount
  useEffect(() => {
    loadCameras();
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      // Only handle if not typing in an input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
        return;
      }

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          if (selectedRecording) {
            handlePlayPause();
          }
          break;
        case 'ArrowLeft':
          e.preventDefault();
          if (selectedRecording) {
            handleSeek(Math.max(0, currentTime - 5));
          }
          break;
        case 'ArrowRight':
          e.preventDefault();
          if (selectedRecording) {
            handleSeek(Math.min(selectedRecording.duration, currentTime + 5));
          }
          break;
        case 'Escape':
          e.preventDefault();
          navigate('/');
          break;
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [selectedRecording, currentTime, navigate]);

  // Load recordings when date or camera changes
  useEffect(() => {
    if (selectedDate && selectedCamera) {
      loadRecordings(selectedDate, selectedCamera);
    }
  }, [selectedDate, selectedCamera]);

  const loadCameras = async () => {
    setCamerasLoading(true);
    setError(null);
    try {
      const camerasData = await apiService.getCameras();
      setCameras(camerasData);
      if (camerasData.length === 0) {
        setError('No cameras available. Please contact administrator.');
      }
    } catch (error: any) {
      console.error('Failed to load cameras:', error);
      setError('Failed to load cameras. Please try again later.');
      setCameras([]);
    } finally {
      setCamerasLoading(false);
    }
  };

  const loadRecordings = async (date: string, cameraId: number) => {
    setLoading(true);
    setError(null);
    try {
      const recordingsData = await apiService.getRecordings(date, cameraId);
      setRecordings(recordingsData);
      if (recordingsData.length === 0) {
        setError(`No recordings found for ${date}. Try selecting a different date.`);
      }
    } catch (error: any) {
      console.error('Failed to load recordings:', error);
      setError(error.response?.data?.error || 'Failed to load recordings. Please try again.');
      setRecordings([]);
    } finally {
      setLoading(false);
    }
  };

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newDate = e.target.value;
    const today = new Date().toISOString().split('T')[0];
    
    // Prevent selecting future dates
    if (newDate > today) {
      setError('Cannot select future dates. Please select today or a past date.');
      return;
    }
    
    setSelectedDate(newDate);
    setSelectedRecording(null);
    setIsPlaying(false);
    setError(null);
  };

  const handleTimeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSelectedTime(e.target.value);
  };

  const handleCameraChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const cameraId = parseInt(e.target.value);
    setSelectedCamera(cameraId || null);
    setSelectedRecording(null);
    setIsPlaying(false);
  };

  const handleRecordingSelect = (recording: VideoRecording) => {
    setSelectedRecording(recording);
    setIsPlaying(false);
    setCurrentTime(0);
    setError(null);
    // Load video stream URL
    if (videoRef.current) {
      const streamUrl = apiService.getPlaybackStreamUrl(recording.id);
      videoRef.current.src = streamUrl;
      videoRef.current.load(); // Reload the video element
      
      // Handle video errors
      videoRef.current.onerror = () => {
        setError('Failed to load video. The recording file may not be available.');
        setIsPlaying(false);
      };
    }
  };

  const handlePlayPause = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleSeek = (seconds: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = seconds;
      setCurrentTime(seconds);
    }
  };

  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  };

  const formatTime = (seconds: number): string => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const formatDateTime = (isoString: string): string => {
    const date = new Date(isoString);
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const maxDate = new Date().toISOString().split('T')[0]; // Today's date

  return (
    <div className="playback-view">
      <div className="playback-header">
        <div className="header-content">
          <div className="header-left">
            <button 
              className="back-button"
              onClick={() => navigate('/')}
              title="Back to Dashboard (Esc)"
            >
              ← Back
            </button>
            <div className="header-text">
              <h1>CCTV Playback</h1>
              <p>Select date, time, and camera to view recorded footage</p>
            </div>
          </div>
        </div>
        {error && (
          <div className="error-message">
            {error}
            <button className="error-close" onClick={() => setError(null)}>×</button>
          </div>
        )}
      </div>

      <div className="playback-container">
        {/* Left Panel - Controls */}
        <div className="playback-controls-panel">
          <div className="control-section">
            <label htmlFor="camera-select">Camera</label>
            {camerasLoading ? (
              <div className="loading-text">Loading cameras...</div>
            ) : (
              <select
                id="camera-select"
                value={selectedCamera || ''}
                onChange={handleCameraChange}
                className="control-input"
                disabled={cameras.length === 0}
              >
                <option value="">Select Camera</option>
                {cameras.map((camera) => (
                  <option key={camera.id} value={camera.id}>
                    {camera.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="control-section">
            <label htmlFor="date-select">Date</label>
            <input
              id="date-select"
              type="date"
              value={selectedDate}
              onChange={handleDateChange}
              max={maxDate}
              className="control-input"
            />
            <small className="date-hint">Cannot select future dates</small>
          </div>

          <div className="control-section">
            <label htmlFor="time-select">Time</label>
            <input
              id="time-select"
              type="time"
              value={selectedTime}
              onChange={handleTimeChange}
              className="control-input"
            />
          </div>

          {/* Recordings List */}
          {selectedCamera && selectedDate && (
            <div className="control-section">
              <label>Available Recordings</label>
              <div className="recordings-list">
                {loading ? (
                  <div className="loading-text">Loading recordings...</div>
                ) : recordings.length === 0 ? (
                  <div className="no-recordings">No recordings found for this date</div>
                ) : (
                  recordings.map((recording) => (
                    <div
                      key={recording.id}
                      className={`recording-item ${
                        selectedRecording?.id === recording.id ? 'selected' : ''
                      }`}
                      onClick={() => handleRecordingSelect(recording)}
                    >
                      <div className="recording-time">
                        {formatDateTime(recording.start_time)} - {formatDateTime(recording.end_time)}
                      </div>
                      <div className="recording-duration">
                        Duration: {formatTime(recording.duration)}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right Panel - Video Player */}
        <div className="playback-video-panel">
          {selectedRecording ? (
            <>
              <div className="video-container">
                <video
                  ref={videoRef}
                  className="playback-video"
                  controls={false}
                  onTimeUpdate={(e) => {
                    setCurrentTime(e.currentTarget.currentTime);
                  }}
                  onEnded={() => setIsPlaying(false)}
                >
                  <source src="" type="video/mp4" />
                  Your browser does not support the video tag.
                </video>
                <div className="video-overlay">
                  <div className="video-info">
                    <div className="video-camera-name">{selectedRecording.camera_name}</div>
                    <div className="video-timestamp">
                      {formatDateTime(selectedRecording.start_time)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Playback Controls */}
              <div className="playback-controls">
                <div className="playback-timeline">
                  <div className="timeline-info">
                    <span>{formatTime(currentTime)}</span>
                    <span>/</span>
                    <span>{formatTime(selectedRecording.duration)}</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max={selectedRecording.duration}
                    value={currentTime}
                    onChange={(e) => handleSeek(parseFloat(e.target.value))}
                    className="timeline-slider"
                  />
                </div>

                <div className="playback-buttons">
                  <button
                    onClick={handlePlayPause}
                    className="playback-btn primary"
                    disabled={!selectedRecording}
                    title="Play/Pause (Space)"
                  >
                    {isPlaying ? 'Pause' : 'Play'}
                  </button>
                  <button
                    onClick={() => handleSeek(Math.max(0, currentTime - 10))}
                    className="playback-btn"
                    disabled={!selectedRecording}
                    title="Rewind 10 seconds"
                  >
                    -10s
                  </button>
                  <button
                    onClick={() => handleSeek(Math.min(selectedRecording.duration, currentTime + 10))}
                    className="playback-btn"
                    disabled={!selectedRecording}
                    title="Forward 10 seconds"
                  >
                    +10s
                  </button>
                  <div className="speed-control">
                    <label>Speed:</label>
                    <select
                      value={playbackSpeed}
                      onChange={(e) => handleSpeedChange(parseFloat(e.target.value))}
                      className="speed-select"
                      disabled={!selectedRecording}
                    >
                      <option value="0.25">0.25x</option>
                      <option value="0.5">0.5x</option>
                      <option value="1">1x</option>
                      <option value="1.5">1.5x</option>
                      <option value="2">2x</option>
                      <option value="4">4x</option>
                    </select>
                  </div>
                </div>
                <div className="keyboard-hints">
                  <small>Keyboard: Space = Play/Pause | ← → = Seek | Esc = Back</small>
                </div>
              </div>
            </>
          ) : (
            <div className="no-video-selected">
              <div className="no-video-icon">VIDEO</div>
              <h3>No Recording Selected</h3>
              <p>Please select a camera, date, and recording to view playback</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PlaybackView;
