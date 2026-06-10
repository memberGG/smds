import React, { useState, useEffect } from 'react';
import { apiService } from '../../services/api';
import type { Staff } from '../../types';
import './DispatchModal.css';

interface DispatchModalProps {
  location: { lat: number; lng: number };
  onClose: () => void;
  onSuccess: () => void;
}

const DispatchModal: React.FC<DispatchModalProps> = ({ location, onClose, onSuccess }) => {
  const [staff, setStaff] = useState<Staff[]>([]);
  const [selectedStaffId, setSelectedStaffId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<'normal' | 'high' | 'urgent' | 'low'>('normal');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [staffLoading, setStaffLoading] = useState(true);

  useEffect(() => {
    loadAvailableStaff();
  }, []);

  const loadAvailableStaff = async () => {
    setStaffLoading(true);
    try {
      const data = await apiService.getAllStaff();
      const availableStaff = data.filter(s => s.status === 'available' || s.status === 'busy');
      setStaff(availableStaff);
      if (availableStaff.length > 0 && selectedStaffId === null) {
        setSelectedStaffId(availableStaff[0].id);
      }
    } catch (error) {
      console.error('Error loading staff:', error);
      setError('Failed to load staff list');
    } finally {
      setStaffLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!title.trim()) {
      setError('Please enter task title');
      return;
    }

    if (!selectedStaffId && staff.length > 0) {
      setError('Please assign a staff member — they will receive this task on their mobile app');
      return;
    }

    // Validate location
    if (!location || typeof location.lat !== 'number' || typeof location.lng !== 'number') {
      setError('Invalid location coordinates');
      return;
    }

    // Validate coordinates are within reasonable range
    if (location.lat < -90 || location.lat > 90 || location.lng < -180 || location.lng > 180) {
      setError('Location coordinates are out of valid range');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await apiService.createTask({
        title: title.trim(),
        description: description.trim() || undefined,
        location,
        staff_id: selectedStaffId || undefined,
        priority,
      });

      onSuccess();
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create task. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Dispatch Task</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <form onSubmit={handleSubmit} className="dispatch-form">
          {error && (
            <div className="alert alert-error">{error}</div>
          )}

          {/* Location info */}
          <div className="form-group">
            <label>Location</label>
            <div className="location-display">
              {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
            </div>
          </div>

          {/* Task title */}
          <div className="form-group">
            <label htmlFor="title">Task Title *</label>
            <input
              type="text"
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Handle traffic congestion"
              required
              disabled={loading}
            />
          </div>

          {/* Task description */}
          <div className="form-group">
            <label htmlFor="description">Task Description</label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe task details..."
              rows={3}
              disabled={loading}
            />
          </div>

          {/* Priority */}
          <div className="form-group">
            <label htmlFor="priority">Priority</label>
            <select
              id="priority"
              value={priority}
              onChange={(e) => setPriority(e.target.value as any)}
              disabled={loading}
            >
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>

          {/* Select staff */}
          <div className="form-group">
            <label htmlFor="staff">Assign to Staff *— assigned staff will receive this task on their mobile app</label>
            {staffLoading ? (
              <div style={{ padding: '8px', color: '#666', fontSize: '14px' }}>Loading staff...</div>
            ) : (
              <select
                id="staff"
                value={selectedStaffId || ''}
                onChange={(e) => setSelectedStaffId(e.target.value ? parseInt(e.target.value) : null)}
                disabled={loading}
              >
                <option value="">Unassigned</option>
                {staff.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.employee_id}) - {s.status === 'available' ? 'Available' : 'Busy'}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Buttons */}
          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
            >
              {loading ? 'Creating...' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default DispatchModal;
