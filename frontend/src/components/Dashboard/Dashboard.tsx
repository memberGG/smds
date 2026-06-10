import React, { useState, useEffect } from 'react';
import { apiService } from '../../services/api';
import { useWebSocket } from '../../services/websocket';
import type { Statistics } from '../../types';
import './Dashboard.css';

const Dashboard: React.FC = () => {
  const [stats, setStats] = useState<Statistics | null>(null);
  const { on, off } = useWebSocket();

  useEffect(() => {
    loadStatistics();
    
    // Update statistics every 30 seconds
    const interval = setInterval(loadStatistics, 30000);
    
    return () => clearInterval(interval);
  }, []);

  // Listen for real-time updates
  useEffect(() => {
    const handleUpdate = () => {
      loadStatistics();
    };
    
    const handleDetectionUpdate = (data: any) => {
      // Update detection statistics in real-time
      setStats(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          detections_24h: {
            total: (prev.detections_24h.total || 0) + (data.total_detections || 0),
            person: (prev.detections_24h.person || 0) + (data.detections?.person || 0),
            vehicle: (prev.detections_24h.vehicle || 0) + 
              ((data.detections?.car || 0) + (data.detections?.bus || 0) + 
               (data.detections?.truck || 0) + (data.detections?.motorcycle || 0))
          }
        };
      });
    };

    on('task_dispatched', handleUpdate);
    on('staff_location_update', handleUpdate);
    on('detection_update', handleDetectionUpdate);

    return () => {
      off('task_dispatched', handleUpdate);
      off('staff_location_update', handleUpdate);
      off('detection_update', handleDetectionUpdate);
    };
  }, [on, off]);

  const loadStatistics = async () => {
    try {
      const data = await apiService.getStatistics();
      setStats(data);
    } catch (error) {
      console.error('Error loading statistics:', error);
    }
  };

  if (!stats) {
    return <div className="dashboard-loading">Loading...</div>;
  }

  return (
    <div className="dashboard">
      {/* Tasks Statistics */}
      <div className="stat-card">
        <div className="stat-header">
          <h4>Tasks</h4>
        </div>
        <div className="stat-grid">
          <div className="stat-item">
            <div className="stat-value">{stats.tasks.total}</div>
            <div className="stat-label">Total</div>
          </div>
          <div className="stat-item">
            <div className="stat-value text-warning">{stats.tasks.pending}</div>
            <div className="stat-label">Pending</div>
          </div>
          <div className="stat-item">
            <div className="stat-value text-info">{stats.tasks.in_progress}</div>
            <div className="stat-label">In Progress</div>
          </div>
          <div className="stat-item">
            <div className="stat-value text-success">{stats.tasks.completed}</div>
            <div className="stat-label">Completed</div>
          </div>
        </div>
      </div>

      {/* Staff Statistics */}
      <div className="stat-card">
        <div className="stat-header">
          <h4>Staff</h4>
        </div>
        <div className="stat-grid">
          <div className="stat-item">
            <div className="stat-value">{stats.staff.total}</div>
            <div className="stat-label">Total</div>
          </div>
          <div className="stat-item">
            <div className="stat-value text-success">{stats.staff.available}</div>
            <div className="stat-label">Available</div>
          </div>
          <div className="stat-item">
            <div className="stat-value text-warning">{stats.staff.busy}</div>
            <div className="stat-label">Busy</div>
          </div>
          <div className="stat-item">
            <div className="stat-value text-muted">{stats.staff.offline}</div>
            <div className="stat-label">Offline</div>
          </div>
        </div>
      </div>

      {/* Detection Statistics */}
      <div className="stat-card">
        <div className="stat-header">
          <h4>24h Detection</h4>
        </div>
        <div className="stat-list">
          <div className="stat-list-item">
            <span>Total Detections</span>
            <strong>{stats.detections_24h.total}</strong>
          </div>
          <div className="stat-list-item">
            <span>Persons</span>
            <strong>{stats.detections_24h.person}</strong>
          </div>
          <div className="stat-list-item">
            <span>Vehicles</span>
            <strong>{stats.detections_24h.vehicle}</strong>
          </div>
        </div>
      </div>

      {/* Current Congestion */}
      <div className="stat-card">
        <div className="stat-header">
          <h4>Current Congestion</h4>
        </div>

        {(() => {
          const lvl = stats.current_congestion.average_level;
          const color = lvl < 20 ? '#22c55e' : lvl < 50 ? '#eab308' : lvl < 80 ? '#f97316' : '#ef4444';
          const label = lvl < 20 ? 'Normal' : lvl < 50 ? 'Moderate' : lvl < 80 ? 'High' : 'Critical';
          return (
            <>
              <div className="congestion-meter">
                <div
                  className="congestion-level"
                  style={{ width: `${lvl}%`, backgroundColor: color }}
                />
              </div>
              <div className="congestion-value-row">
                <span className="congestion-value" style={{ color }}>{lvl.toFixed(1)}%</span>
                <span className="congestion-label-badge" style={{ background: color }}>{label}</span>
              </div>
            </>
          );
        })()}
      </div>
    </div>
  );
};

export default Dashboard;
