import React, { useState, useEffect } from 'react';
import { apiService } from '../../services/api';
import { useWebSocket } from '../../services/websocket';
import type { Staff } from '../../types';
import './StaffList.css';

const StaffList: React.FC = () => {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [filter, setFilter] = useState<'all' | 'available' | 'busy' | 'offline'>('all');
  const { on, off } = useWebSocket();

  useEffect(() => {
    loadStaff();
  }, []);

  useEffect(() => {
    // Listen for staff location updates
    const handleStaffUpdate = (data: Staff) => {
      setStaff((prev) => {
        const index = prev.findIndex(s => s.id === data.id);
        if (index >= 0) {
          const newStaff = [...prev];
          newStaff[index] = data;
          return newStaff;
        }
        return [...prev, data];
      });
    };

    on('staff_location_update', handleStaffUpdate);

    return () => {
      off('staff_location_update', handleStaffUpdate);
    };
  }, [on, off]);

  const loadStaff = async () => {
    try {
      const data = await apiService.getAllStaff();
      setStaff(data);
    } catch (error) {
      console.error('Error loading staff:', error);
    }
  };

  const filteredStaff = filter === 'all' 
    ? staff 
    : staff.filter(s => s.status === filter);

  const getStatusText = (status: string) => {
    switch (status) {
      case 'available': return 'Available';
      case 'busy': return 'Busy';
      case 'offline': return 'Offline';
      default: return 'Unknown';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'available': return '#4caf50';
      case 'busy': return '#ff9800';
      case 'offline': return '#9e9e9e';
      default: return '#666';
    }
  };

  return (
    <div className="staff-list">
      {/* Filters */}
      <div className="staff-filters">
        <button
          className={`filter-btn ${filter === 'all' ? 'active' : ''}`}
          onClick={() => setFilter('all')}
        >
          All
        </button>
        <button
          className={`filter-btn ${filter === 'available' ? 'active' : ''}`}
          onClick={() => setFilter('available')}
        >
          Available
        </button>
        <button
          className={`filter-btn ${filter === 'busy' ? 'active' : ''}`}
          onClick={() => setFilter('busy')}
        >
          Busy
        </button>
      </div>

      {/* Staff cards list */}
      <div className="staff-cards">
        {filteredStaff.length === 0 ? (
          <div className="empty-state">
            <p>No {filter === 'all' ? '' : filter} staff</p>
          </div>
        ) : (
          filteredStaff.map(staffMember => (
            <div key={staffMember.id} className="staff-card">
              <div className="staff-header">
                <div className="staff-avatar">
                  <span style={{ fontSize: '24px', fontWeight: 'bold' }}>S</span>
                </div>
                <div className="staff-info">
                  <h4>{staffMember.name}</h4>
                  <span className="staff-id">{staffMember.employee_id}</span>
                </div>
                <div 
                  className="staff-status-badge"
                  style={{ color: getStatusColor(staffMember.status) }}
                >
                  {getStatusText(staffMember.status)}
                </div>
              </div>
              
              <div className="staff-details">
                {staffMember.phone && (
                  <div className="staff-detail-item">
                    <span>Phone:</span>
                    <span>{staffMember.phone}</span>
                  </div>
                )}
                <div className="staff-detail-item">
                  <span>Location:</span>
                  <span>
                    {staffMember.current_location
                      ? 'Has location'
                      : 'No location'}
                  </span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <button className="btn btn-secondary" onClick={loadStaff} style={{ marginTop: '12px', width: '100%' }}>
        Refresh List
      </button>
    </div>
  );
};

export default StaffList;
