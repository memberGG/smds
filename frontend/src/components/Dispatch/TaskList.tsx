import React, { useState, useEffect } from 'react';
import { apiService } from '../../services/api';
import { useWebSocket } from '../../services/websocket';
import type { Task, Staff } from '../../types';
import './TaskList.css';

interface TaskListProps {
  onTaskClick?: (task: Task) => void;
}

type SortOption = 'created_desc' | 'created_asc' | 'priority_desc' | 'priority_asc' | 'status';

const TaskList: React.FC<TaskListProps> = ({ onTaskClick }) => {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [filter, setFilter] = useState<'all' | 'pending' | 'assigned' | 'in_progress' | 'completed'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortOption>('created_desc');
  const [selectedTasks, setSelectedTasks] = useState<Set<number>>(new Set());
  const [showBatchActions, setShowBatchActions] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<number | null>(null);
  const [showStats, setShowStats] = useState(false);
  const { on, off } = useWebSocket();

  useEffect(() => {
    loadTasks();
    loadStaff();
  }, []);

  useEffect(() => {
    const handleTaskUpdate = (data: Task) => {
      setTasks((prev) =>
        prev.map((t) => (t.id === data.id ? data : t))
      );
    };

    const handleTaskDelete = (data: { task_id: number }) => {
      setTasks((prev) => prev.filter((t) => t.id !== data.task_id));
    };

    const handleTaskDispatched = (data: Task) => {
      setTasks((prev) => [data, ...prev]);
    };

    on('task_updated', handleTaskUpdate);
    on('task_deleted', handleTaskDelete);
    on('task_dispatched', handleTaskDispatched);

    return () => {
      off('task_updated', handleTaskUpdate);
      off('task_deleted', handleTaskDelete);
      off('task_dispatched', handleTaskDispatched);
    };
  }, [on, off]);

  const loadTasks = async () => {
    try {
      const data = await apiService.getAllTasks();
      setTasks(data);
    } catch (error) {
      console.error('Error loading tasks:', error);
    }
  };

  const loadStaff = async () => {
    try {
      const data = await apiService.getAllStaff();
      setStaff(data);
    } catch (error) {
      console.error('Error loading staff:', error);
    }
  };

  const handleEdit = (task: Task) => {
    setEditingTask({ ...task });
    setShowEditModal(true);
  };

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleDelete = async (taskId: number) => {
    try {
      await apiService.deleteTask(taskId);
      setShowDeleteConfirm(null);
      setSuccess('Task deleted successfully');
      setTimeout(() => setSuccess(null), 3000);
      loadTasks();
    } catch (error: any) {
      setError(error.response?.data?.error || 'Failed to delete task');
      setTimeout(() => setError(null), 5000);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask) return;

    if (!editingTask.title.trim()) {
      setError('Task title is required');
      setTimeout(() => setError(null), 5000);
      return;
    }

    try {
      await apiService.updateTask(editingTask.id, {
        title: editingTask.title,
        description: editingTask.description,
        location: editingTask.location,
        staff_id: editingTask.staff_id,
        priority: editingTask.priority,
        status: editingTask.status,
      });
      setShowEditModal(false);
      setEditingTask(null);
      setSuccess('Task updated successfully');
      setTimeout(() => setSuccess(null), 3000);
      loadTasks();
    } catch (error: any) {
      setError(error.response?.data?.error || 'Failed to update task');
      setTimeout(() => setError(null), 5000);
    }
  };

  // Search and filter tasks
  const filteredTasks = tasks.filter(task => {
    // Status filter
    if (filter !== 'all' && task.status !== filter) return false;
    
    // Search query
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      const matchesTitle = task.title.toLowerCase().includes(query);
      const matchesDescription = task.description?.toLowerCase().includes(query);
      const matchesStaff = task.staff_id && staff.find(s => s.id === task.staff_id)?.name.toLowerCase().includes(query);
      if (!matchesTitle && !matchesDescription && !matchesStaff) return false;
    }
    
    return true;
  });

  // Sort tasks
  const sortedTasks = [...filteredTasks].sort((a, b) => {
    switch (sortBy) {
      case 'created_desc':
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      case 'created_asc':
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      case 'priority_desc':
        const priorityOrder: { [key: string]: number } = { urgent: 4, high: 3, normal: 2, low: 1 };
        return (priorityOrder[b.priority] || 0) - (priorityOrder[a.priority] || 0);
      case 'priority_asc':
        const priorityOrderAsc: { [key: string]: number } = { urgent: 4, high: 3, normal: 2, low: 1 };
        return (priorityOrderAsc[a.priority] || 0) - (priorityOrderAsc[b.priority] || 0);
      case 'status':
        return a.status.localeCompare(b.status);
      default:
        return 0;
    }
  });

  // Calculate statistics
  const stats = {
    total: tasks.length,
    pending: tasks.filter(t => t.status === 'pending').length,
    assigned: tasks.filter(t => t.status === 'assigned').length,
    in_progress: tasks.filter(t => t.status === 'in_progress').length,
    completed: tasks.filter(t => t.status === 'completed').length,
    cancelled: tasks.filter(t => t.status === 'cancelled').length,
    urgent: tasks.filter(t => t.priority === 'urgent').length,
    high: tasks.filter(t => t.priority === 'high').length,
  };

  // Batch operations
  const handleSelectTask = (taskId: number) => {
    setSelectedTasks(prev => {
      const newSet = new Set(prev);
      if (newSet.has(taskId)) {
        newSet.delete(taskId);
      } else {
        newSet.add(taskId);
      }
      return newSet;
    });
  };

  const handleSelectAll = () => {
    if (selectedTasks.size === sortedTasks.length) {
      setSelectedTasks(new Set());
    } else {
      setSelectedTasks(new Set(sortedTasks.map(t => t.id)));
    }
  };

  const handleBatchAssign = async (staffId: number) => {
    const count = selectedTasks.size;
    try {
      const promises = Array.from(selectedTasks).map(taskId =>
        apiService.updateTask(taskId, { staff_id: staffId, status: 'assigned' })
      );
      await Promise.all(promises);
      setSelectedTasks(new Set());
      setShowBatchActions(false);
      setSuccess(`Successfully assigned ${count} task(s)`);
      setTimeout(() => setSuccess(null), 3000);
      loadTasks();
    } catch (error: any) {
      setError(error.response?.data?.error || 'Failed to assign tasks');
      setTimeout(() => setError(null), 5000);
    }
  };

  const handleBatchComplete = async () => {
    const count = selectedTasks.size;
    try {
      const promises = Array.from(selectedTasks).map(taskId =>
        apiService.updateTask(taskId, { status: 'completed' })
      );
      await Promise.all(promises);
      setSelectedTasks(new Set());
      setShowBatchActions(false);
      setSuccess(`Successfully completed ${count} task(s)`);
      setTimeout(() => setSuccess(null), 3000);
      loadTasks();
    } catch (error: any) {
      setError(error.response?.data?.error || 'Failed to complete tasks');
      setTimeout(() => setError(null), 5000);
    }
  };

  const handleBatchDelete = async () => {
    const count = selectedTasks.size;
    if (!window.confirm(`Are you sure you want to delete ${count} task(s)?`)) {
      return;
    }
    try {
      const promises = Array.from(selectedTasks).map(taskId =>
        apiService.deleteTask(taskId)
      );
      await Promise.all(promises);
      setSelectedTasks(new Set());
      setShowBatchActions(false);
      setSuccess(`Successfully deleted ${count} task(s)`);
      setTimeout(() => setSuccess(null), 3000);
      loadTasks();
    } catch (error: any) {
      setError(error.response?.data?.error || 'Failed to delete tasks');
      setTimeout(() => setError(null), 5000);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending': return '#ff9800';
      case 'assigned': return '#2196f3';
      case 'in_progress': return '#9c27b0';
      case 'completed': return '#4caf50';
      case 'cancelled': return '#9e9e9e';
      default: return '#666';
    }
  };

  const getStatusText = (status: string) => {
    const map: { [key: string]: string } = {
      pending: 'Pending',
      assigned: 'Assigned',
      in_progress: 'In Progress',
      completed: 'Completed',
      cancelled: 'Cancelled',
    };
    return map[status] || status;
  };

  const getPriorityText = (priority: string) => {
    const map: { [key: string]: string } = {
      low: 'Low',
      normal: 'Normal',
      high: 'High',
      urgent: 'Urgent',
    };
    return map[priority] || priority;
  };

  return (
    <div className="task-list">
      <div className="task-list-header">
        <h3>Task Management</h3>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <button 
            className="btn-icon-small" 
            onClick={() => setShowStats(!showStats)} 
            title="Show Statistics"
            style={{ fontSize: '14px', padding: '6px 12px' }}
          >
            Stats
          </button>
          <button className="btn-refresh" onClick={loadTasks} title="Refresh">
            Refresh
          </button>
        </div>
      </div>

      {/* Statistics Panel */}
      {showStats && (
        <div className="stats-panel">
          <div className="stats-grid">
            <div className="stat-item">
              <div className="stat-value">{stats.total}</div>
              <div className="stat-label">Total</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">{stats.pending}</div>
              <div className="stat-label">Pending</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">{stats.in_progress}</div>
              <div className="stat-label">In Progress</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">{stats.completed}</div>
              <div className="stat-label">Completed</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">{stats.urgent}</div>
              <div className="stat-label">Urgent</div>
            </div>
            <div className="stat-item">
              <div className="stat-value">{stats.high}</div>
              <div className="stat-label">High Priority</div>
            </div>
          </div>
        </div>
      )}

      {/* Error and success messages */}
      {error && (
        <div className="message message-error" style={{ margin: '10px 0', padding: '10px', background: '#fee', color: '#c33', borderRadius: '4px' }}>
          {error}
        </div>
      )}
      {success && (
        <div className="message message-success" style={{ margin: '10px 0', padding: '10px', background: '#efe', color: '#3c3', borderRadius: '4px' }}>
          {success}
        </div>
      )}

      {/* Search and Sort Controls */}
      <div className="task-controls">
        <div className="search-box">
          <input
            type="text"
            placeholder="Search tasks..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="search-input"
          />
        </div>
        <div className="sort-controls">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            className="sort-select"
          >
            <option value="created_desc">Newest First</option>
            <option value="created_asc">Oldest First</option>
            <option value="priority_desc">Priority: High to Low</option>
            <option value="priority_asc">Priority: Low to High</option>
            <option value="status">By Status</option>
          </select>
        </div>
      </div>

      {/* Batch Actions Bar */}
      {selectedTasks.size > 0 && (
        <div className="batch-actions-bar">
          <span>{selectedTasks.size} task(s) selected</span>
          <div className="batch-buttons">
            <select
              onChange={(e) => {
                if (e.target.value) {
                  handleBatchAssign(parseInt(e.target.value));
                  e.target.value = '';
                }
              }}
              className="batch-select"
            >
              <option value="">Assign to...</option>
              {staff.map(s => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.employee_id})
                </option>
              ))}
            </select>
            <button className="btn btn-secondary" onClick={handleBatchComplete}>
              Complete
            </button>
            <button className="btn btn-danger" onClick={handleBatchDelete}>
              Delete
            </button>
            <button className="btn btn-secondary" onClick={() => setSelectedTasks(new Set())}>
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="task-filters">
        <button
          className={`filter-btn ${filter === 'all' ? 'active' : ''}`}
          onClick={() => setFilter('all')}
        >
          All
        </button>
        <button
          className={`filter-btn ${filter === 'pending' ? 'active' : ''}`}
          onClick={() => setFilter('pending')}
        >
          Pending
        </button>
        <button
          className={`filter-btn ${filter === 'assigned' ? 'active' : ''}`}
          onClick={() => setFilter('assigned')}
        >
          Assigned
        </button>
        <button
          className={`filter-btn ${filter === 'in_progress' ? 'active' : ''}`}
          onClick={() => setFilter('in_progress')}
        >
          In Progress
        </button>
        <button
          className={`filter-btn ${filter === 'completed' ? 'active' : ''}`}
          onClick={() => setFilter('completed')}
        >
          Completed
        </button>
      </div>

      {/* Task list */}
      <div className="task-items">
        {sortedTasks.length === 0 ? (
          <div className="empty-state">
            <p>No {filter === 'all' ? '' : getStatusText(filter)} tasks{searchQuery ? ` matching "${searchQuery}"` : ''}</p>
          </div>
        ) : (
          <>
            {sortedTasks.length > 0 && (
              <div className="select-all-bar">
                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={selectedTasks.size === sortedTasks.length && sortedTasks.length > 0}
                    onChange={handleSelectAll}
                  />
                  <span>Select All ({sortedTasks.length})</span>
                </label>
              </div>
            )}
            {sortedTasks.map((task) => (
              <div key={task.id} className={`task-item ${selectedTasks.has(task.id) ? 'selected' : ''}`}>
                <div className="task-item-header">
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', flex: 1 }}>
                    <input
                      type="checkbox"
                      checked={selectedTasks.has(task.id)}
                      onChange={() => handleSelectTask(task.id)}
                      onClick={(e) => e.stopPropagation()}
                    />
                    <h4 style={{ margin: 0, flex: 1 }}>{task.title}</h4>
                  </label>
                  <div className="task-actions">
                    <button
                      className="btn-icon-small"
                      onClick={() => handleEdit(task)}
                      title="Edit"
                    >
                      Edit
                    </button>
                    <button
                      className="btn-icon-small btn-danger"
                      onClick={() => setShowDeleteConfirm(task.id)}
                      title="Delete"
                    >
                      Delete
                    </button>
                  </div>
                </div>

              {task.description && (
                <p className="task-description">{task.description}</p>
              )}

              <div className="task-meta">
                <span
                  className="task-status"
                  style={{ backgroundColor: getStatusColor(task.status) }}
                >
                  {getStatusText(task.status)}
                </span>
                <span className="task-priority">
                  Priority: {getPriorityText(task.priority)}
                </span>
                {task.staff_id && (
                  <span className="task-staff">
                    Staff: {staff.find(s => s.id === task.staff_id)?.name || `#${task.staff_id}`}
                  </span>
                )}
              </div>

              <div className="task-location">
                Location: {task.location.lat.toFixed(4)}, {task.location.lng.toFixed(4)}
              </div>

              {onTaskClick && (
                <button
                  className="btn-view-location"
                  onClick={() => onTaskClick(task)}
                >
                  View Location
                </button>
              )}
              </div>
            ))}
          </>
        )}
      </div>

      {/* Edit modal */}
      {showEditModal && editingTask && (
        <div className="modal-overlay" onClick={() => setShowEditModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Edit Task</h2>
              <button className="modal-close" onClick={() => setShowEditModal(false)}>×</button>
            </div>

            <form onSubmit={handleSaveEdit} className="edit-task-form">
              <div className="form-group">
                <label>Title *</label>
                <input
                  type="text"
                  value={editingTask.title}
                  onChange={(e) => setEditingTask({ ...editingTask, title: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label>Description</label>
                <textarea
                  value={editingTask.description || ''}
                  onChange={(e) => setEditingTask({ ...editingTask, description: e.target.value })}
                  rows={3}
                />
              </div>

              <div className="form-group">
                <label>Priority</label>
                <select
                  value={editingTask.priority}
                  onChange={(e) => setEditingTask({ ...editingTask, priority: e.target.value as any })}
                >
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>

              <div className="form-group">
                <label>Status</label>
                <select
                  value={editingTask.status}
                  onChange={(e) => setEditingTask({ ...editingTask, status: e.target.value as any })}
                >
                  <option value="pending">Pending</option>
                  <option value="assigned">Assigned</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              <div className="form-group">
                <label>Assign to Staff</label>
                <select
                  value={editingTask.staff_id || ''}
                  onChange={(e) => setEditingTask({ ...editingTask, staff_id: e.target.value ? parseInt(e.target.value) : undefined })}
                >
                  <option value="">Unassigned</option>
                  {staff.map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.employee_id})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowEditModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation */}
      {showDeleteConfirm && (
        <div className="modal-overlay" onClick={() => setShowDeleteConfirm(null)}>
          <div className="modal-content modal-small" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Confirm Delete</h2>
              <button className="modal-close" onClick={() => setShowDeleteConfirm(null)}>×</button>
            </div>
            <div className="modal-body">
              <p>Are you sure you want to delete this task? This action cannot be undone.</p>
            </div>
            <div className="form-actions">
              <button
                className="btn btn-secondary"
                onClick={() => setShowDeleteConfirm(null)}
              >
                Cancel
              </button>
              <button
                className="btn btn-danger"
                onClick={() => handleDelete(showDeleteConfirm)}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TaskList;
