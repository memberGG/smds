import React, { useState } from 'react';
import { Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { apiService } from '../../services/api';
import type { Task } from '../../types';

interface TaskMarkersProps {
  tasks: Task[];
  onTaskUpdate?: () => void;
}

// Create task icon
const createTaskIcon = (priority: string, status: string) => {
  const priorityColors: { [key: string]: string } = {
    low: '#2196f3',
    normal: '#4caf50',
    high: '#ff9800',
    urgent: '#f44336',
  };

  const color = priorityColors[priority] || priorityColors.normal;
  
  // Adjust opacity based on status
  const opacity = status === 'completed' ? '0.5' : '1';

  return L.divIcon({
    html: `
      <div style="
        background-color: ${color};
        width: 36px;
        height: 36px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 3px solid white;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        font-size: 20px;
        opacity: ${opacity};
        color: white;
        font-weight: bold;
      ">
        T
      </div>
    `,
    className: 'custom-task-icon',
    iconSize: [36, 36],
    iconAnchor: [18, 18],
    popupAnchor: [0, -18],
  });
};

// Get priority text
const getPriorityText = (priority: string) => {
  const priorityMap: { [key: string]: string } = {
    low: 'Low',
    normal: 'Normal',
    high: 'High',
    urgent: 'Urgent',
  };
  return priorityMap[priority] || priority;
};

const TaskMarkers: React.FC<TaskMarkersProps> = ({ tasks, onTaskUpdate }) => {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);

  const [error, setError] = useState<string | null>(null);

  const handleDelete = async (taskId: number) => {
    try {
      await apiService.deleteTask(taskId);
      setShowDeleteConfirm(null);
      if (onTaskUpdate) onTaskUpdate();
    } catch (error: any) {
      setError(error.response?.data?.error || 'Failed to delete task');
      setTimeout(() => setError(null), 5000);
    }
  };

  const handleStatusChange = async (task: Task, newStatus: string) => {
    try {
      await apiService.updateTask(task.id, { status: newStatus as any });
      if (onTaskUpdate) onTaskUpdate();
    } catch (error: any) {
      setError(error.response?.data?.error || 'Failed to update task status');
      setTimeout(() => setError(null), 5000);
    }
  };

  return (
    <>
      {error && (
        <div style={{
          position: 'fixed',
          top: '20px',
          right: '20px',
          background: '#fee',
          color: '#c33',
          padding: '12px 20px',
          borderRadius: '4px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
          zIndex: 10001,
          maxWidth: '300px'
        }}>
          {error}
        </div>
      )}
      {tasks.map((task) => {
        if (!task.location) return null;

        return (
          <Marker
            key={task.id}
            position={[task.location.lat, task.location.lng]}
            icon={createTaskIcon(task.priority, task.status)}
          >
            <Popup>
              <div style={{ minWidth: '200px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <h3 style={{ margin: 0, fontSize: '16px' }}>{task.title}</h3>
                  <div style={{ display: 'flex', gap: '4px' }}>
                    <button
                      onClick={() => {
                        // Open edit modal in parent component
                        if (onTaskUpdate) {
                          // For now, just show alert with edit option
                          // In future, can integrate with TaskList edit modal
                          const edit = window.confirm(`Edit task: ${task.title}?\n\nThis will open the edit form in the task list.`);
                          if (edit) {
                            // Scroll to task list and highlight the task
                            window.dispatchEvent(new CustomEvent('scrollToTask', { detail: task.id }));
                          }
                        }
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: '14px',
                        padding: '4px',
                        color: '#667eea'
                      }}
                      title="Edit (opens in task list)"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => setShowDeleteConfirm(task.id)}
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: '14px',
                        padding: '4px',
                        color: '#dc3545'
                      }}
                      title="Delete"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                {task.description && (
                  <p style={{ fontSize: '12px', color: '#666', marginBottom: '8px' }}>{task.description}</p>
                )}

                <div style={{ marginBottom: '8px' }}>
                  <strong>Status:</strong>
                  <select
                    value={task.status}
                    onChange={(e) => handleStatusChange(task, e.target.value)}
                    style={{
                      marginLeft: '8px',
                      padding: '4px 8px',
                      border: '1px solid #ddd',
                      borderRadius: '4px',
                      fontSize: '12px'
                    }}
                  >
                    <option value="pending">Pending</option>
                    <option value="assigned">Assigned</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>

                <p style={{ fontSize: '12px', marginBottom: '4px' }}>
                  <strong>Priority:</strong> {getPriorityText(task.priority)}
                </p>
                {task.staff_id && (
                  <p style={{ fontSize: '12px', marginBottom: '4px' }}>
                    <strong>Assigned to:</strong> Staff #{task.staff_id}
                  </p>
                )}
                <p style={{ fontSize: '11px', color: '#999', marginTop: '8px' }}>
                  {new Date(task.created_at).toLocaleString()}
                </p>
              </div>
            </Popup>
          </Marker>
        );
      })}

      {/* Delete confirmation */}
      {showDeleteConfirm && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10000
          }}
          onClick={() => setShowDeleteConfirm(null)}
        >
          <div
            style={{
              background: 'white',
              padding: '20px',
              borderRadius: '8px',
              maxWidth: '300px',
              width: '90%'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ marginTop: 0 }}>Confirm Delete</h3>
            <p>Are you sure you want to delete this task? This action cannot be undone.</p>
            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button
                onClick={() => setShowDeleteConfirm(null)}
                style={{
                  padding: '8px 16px',
                  background: '#f0f0f0',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer'
                }}
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(showDeleteConfirm)}
                style={{
                  padding: '8px 16px',
                  background: '#f44336',
                  color: 'white',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer'
                }}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default TaskMarkers;
