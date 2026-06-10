import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiService } from '../../services/api';
import { useAuth } from '../../services/auth';
import type { User, Staff } from '../../types';
import './UserManagement.css';

const UserManagement: React.FC = () => {
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<User[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [activeTab, setActiveTab] = useState<'users' | 'staff'>('users');
  
  // Edit mode state
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editForm, setEditForm] = useState({
    username: '',
    email: '',
    role: 'operator' as 'admin' | 'operator',
    password: '',
    is_active: true
  });
  
  // Create user form state
  const [showCreateUserForm, setShowCreateUserForm] = useState(false);
  const [createUserForm, setCreateUserForm] = useState({
    username: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'operator' as 'admin' | 'operator'
  });

  // Create staff form state
  const [showCreateStaffForm, setShowCreateStaffForm] = useState(false);
  const [createStaffForm, setCreateStaffForm] = useState({
    name: '',
    employee_id: '',
    phone: ''
  });

  // Load user list
  useEffect(() => {
    if (currentUser && currentUser.role === 'admin') {
      if (activeTab === 'users') {
        loadUsers();
      } else {
        loadStaff();
      }
    }
  }, [currentUser, activeTab]);

  const loadUsers = async () => {
    try {
      setLoading(true);
      const userList = await apiService.getAllUsers();
      setUsers(userList);
    } catch (error: any) {
      setMessage({
        type: 'error',
        text: error.response?.data?.error || 'Failed to load user list'
      });
    } finally {
      setLoading(false);
    }
  };

  const loadStaff = async () => {
    try {
      setLoading(true);
      const staffList = await apiService.getAllStaff();
      setStaff(staffList);
    } catch (error: any) {
      setMessage({
        type: 'error',
        text: error.response?.data?.error || 'Failed to load staff list'
      });
    } finally {
      setLoading(false);
    }
  };

  // Check permissions
  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <div className="user-management-container">
        <div className="user-management-box">
          <h2>Access Denied</h2>
          <p>Only administrators can manage accounts</p>
          <button className="btn btn-primary" onClick={() => navigate('/')}>
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  // Start editing user
  const handleEdit = (user: User) => {
    setEditingUser(user);
    setEditForm({
      username: user.username,
      email: user.email || '',
      role: user.role,
      password: '',
      is_active: user.is_active
    });
    setMessage(null);
  };

  // Cancel editing
  const handleCancelEdit = () => {
    setEditingUser(null);
    setEditForm({
      username: '',
      email: '',
      role: 'operator',
      password: '',
      is_active: true
    });
  };

  // Save edit
  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    setMessage(null);
    
    // Validate password length if provided
    if (editForm.password && editForm.password.length < 6) {
      setMessage({ type: 'error', text: 'Password must be at least 6 characters' });
      return;
    }

    try {
      const updateData: any = {
        username: editForm.username,
        email: editForm.email,
        role: editForm.role,
        is_active: editForm.is_active
      };
      
      // Only update password if provided
      if (editForm.password) {
        updateData.password = editForm.password;
      }

      await apiService.updateUser(editingUser.id, updateData);
      setMessage({ type: 'success', text: 'User updated successfully' });
      handleCancelEdit();
      loadUsers();
    } catch (error: any) {
      setMessage({
        type: 'error',
        text: error.response?.data?.error || 'Failed to update user'
      });
    }
  };

  // Delete user
  const handleDelete = async (userId: number, username: string) => {
    if (!window.confirm(`Are you sure you want to delete user "${username}"? This action cannot be undone.`)) {
      return;
    }

    try {
      await apiService.deleteUser(userId);
      setMessage({ type: 'success', text: `User "${username}" has been deleted` });
      loadUsers();
    } catch (error: any) {
      setMessage({
        type: 'error',
        text: error.response?.data?.error || 'Failed to delete user'
      });
    }
  };

  // Create user
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    // Validation
    if (!createUserForm.username || !createUserForm.password) {
      setMessage({ type: 'error', text: 'Please fill in all required fields' });
      return;
    }

    if (createUserForm.password !== createUserForm.confirmPassword) {
      setMessage({ type: 'error', text: 'Passwords do not match' });
      return;
    }

    if (createUserForm.password.length < 6) {
      setMessage({ type: 'error', text: 'Password must be at least 6 characters' });
      return;
    }

    try {
      await apiService.createUser({
        username: createUserForm.username,
        password: createUserForm.password,
        role: createUserForm.role,
        email: createUserForm.email || undefined
      });
      
      setMessage({ type: 'success', text: `User "${createUserForm.username}" created successfully` });
      setShowCreateUserForm(false);
      setCreateUserForm({
        username: '',
        email: '',
        password: '',
        confirmPassword: '',
        role: 'operator'
      });
      loadUsers();
    } catch (error: any) {
      setMessage({
        type: 'error',
        text: error.response?.data?.error || 'Failed to create user'
      });
    }
  };

  // Create staff
  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    // Validation
    if (!createStaffForm.name || !createStaffForm.employee_id) {
      setMessage({ type: 'error', text: 'Please fill in name and employee ID' });
      return;
    }

    try {
      await apiService.createStaff({
        name: createStaffForm.name,
        employee_id: createStaffForm.employee_id,
        phone: createStaffForm.phone || undefined
      });
      
      setMessage({ type: 'success', text: `Staff "${createStaffForm.name}" created successfully` });
      setShowCreateStaffForm(false);
      setCreateStaffForm({
        name: '',
        employee_id: '',
        phone: ''
      });
      loadStaff();
    } catch (error: any) {
      setMessage({
        type: 'error',
        text: error.response?.data?.error || 'Failed to create staff'
      });
    }
  };

  return (
    <div className="user-management-container">
      <div className="user-management-box">
        <div className="user-management-header">
          <h2>Account Management</h2>
          <button className="btn-close" onClick={() => navigate('/')}>
            ×
          </button>
        </div>

        {/* Message notification */}
        {message && (
          <div className={`message ${message.type}`}>
            {message.text}
          </div>
        )}

        {/* Tab buttons */}
        <div className="tab-buttons">
          <button
            className={`tab-btn ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('users');
              setMessage(null);
              setShowCreateUserForm(false);
              setShowCreateStaffForm(false);
              setEditingUser(null);
            }}
          >
            Users
          </button>
          <button
            className={`tab-btn ${activeTab === 'staff' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('staff');
              setMessage(null);
              setShowCreateUserForm(false);
              setShowCreateStaffForm(false);
              setEditingUser(null);
            }}
          >
            Staff
          </button>
        </div>

        {/* Users Tab */}
        {activeTab === 'users' && (
          <>
            {/* Action buttons */}
            <div className="user-management-actions">
              <button
                className="btn btn-primary"
                onClick={() => {
                  setShowCreateUserForm(!showCreateUserForm);
                  setEditingUser(null);
                  setMessage(null);
                }}
              >
                {showCreateUserForm ? 'Cancel' : 'Create New User'}
              </button>
              <button className="btn btn-secondary" onClick={loadUsers}>
                Refresh List
              </button>
            </div>

            {/* Create user form */}
            {showCreateUserForm && (
              <div className="create-user-form">
                <h3>Create New User</h3>
                <form onSubmit={handleCreateUser}>
                  <div className="form-group">
                    <label>Username *</label>
                    <input
                      type="text"
                      value={createUserForm.username}
                      onChange={(e) => setCreateUserForm({ ...createUserForm, username: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Email (Optional)</label>
                    <input
                      type="email"
                      value={createUserForm.email}
                      onChange={(e) => setCreateUserForm({ ...createUserForm, email: e.target.value })}
                    />
                  </div>
                  <div className="form-group">
                    <label>Role *</label>
                    <select
                      value={createUserForm.role}
                      onChange={(e) => setCreateUserForm({ ...createUserForm, role: e.target.value as 'admin' | 'operator' })}
                    >
                      <option value="operator">Operator</option>
                      <option value="admin">Admin</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Password *</label>
                    <input
                      type="password"
                      value={createUserForm.password}
                      onChange={(e) => setCreateUserForm({ ...createUserForm, password: e.target.value })}
                      required
                      minLength={6}
                    />
                  </div>
                  <div className="form-group">
                    <label>Confirm Password *</label>
                    <input
                      type="password"
                      value={createUserForm.confirmPassword}
                      onChange={(e) => setCreateUserForm({ ...createUserForm, confirmPassword: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-actions">
                    <button type="submit" className="btn btn-primary">
                      Create
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        setShowCreateUserForm(false);
                        setCreateUserForm({
                          username: '',
                          email: '',
                          password: '',
                          confirmPassword: '',
                          role: 'operator'
                        });
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* User list */}
            <div className="user-list">
              <h3>User List ({users.length})</h3>
              {loading ? (
                <div className="loading">Loading...</div>
              ) : users.length === 0 ? (
                <div className="empty-state">No users found</div>
              ) : (
                <table className="user-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Username</th>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Status</th>
                      <th>Created At</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user) => (
                      <tr key={user.id} className={editingUser?.id === user.id ? 'editing' : ''}>
                        {editingUser?.id === user.id ? (
                          <>
                            <td>{user.id}</td>
                            <td>
                              <input
                                type="text"
                                value={editForm.username}
                                onChange={(e) => setEditForm({ ...editForm, username: e.target.value })}
                                className="edit-input"
                              />
                            </td>
                            <td>
                              <input
                                type="email"
                                value={editForm.email}
                                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                                className="edit-input"
                              />
                            </td>
                            <td>
                              <select
                                value={editForm.role}
                                onChange={(e) => setEditForm({ ...editForm, role: e.target.value as 'admin' | 'operator' })}
                                className="edit-select"
                                disabled={editingUser?.id === currentUser.id}
                              >
                                <option value="operator">Operator</option>
                                <option value="admin">Admin</option>
                              </select>
                              {editingUser?.id === currentUser.id && (
                                <small style={{ display: 'block', color: '#999', fontSize: '11px', marginTop: '4px' }}>
                                  Cannot modify your own role
                                </small>
                              )}
                            </td>
                            <td>
                              <label className="toggle-switch">
                                <input
                                  type="checkbox"
                                  checked={editForm.is_active}
                                  onChange={(e) => setEditForm({ ...editForm, is_active: e.target.checked })}
                                />
                                <span className="toggle-slider"></span>
                              </label>
                            </td>
                            <td>{new Date(user.created_at).toLocaleDateString()}</td>
                            <td>
                              <div className="action-buttons">
                                <button
                                  className="btn btn-sm btn-success"
                                  onClick={handleSaveEdit}
                                >
                                  Save
                                </button>
                                <button
                                  className="btn btn-sm btn-secondary"
                                  onClick={handleCancelEdit}
                                >
                                  Cancel
                                </button>
                              </div>
                            </td>
                          </>
                        ) : (
                          <>
                            <td>{user.id}</td>
                            <td>{user.username}</td>
                            <td>{user.email || '-'}</td>
                            <td>
                              <span className={`role-badge ${user.role}`}>
                                {user.role === 'admin' ? 'Admin' : 'Operator'}
                              </span>
                            </td>
                            <td>
                              <span className={`status-badge ${user.is_active ? 'active' : 'inactive'}`}>
                                {user.is_active ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                            <td>{new Date(user.created_at).toLocaleDateString()}</td>
                            <td>
                              <div className="action-buttons">
                                <button
                                  className="btn btn-sm btn-primary"
                                  onClick={() => handleEdit(user)}
                                >
                                  Edit
                                </button>
                                <button
                                  className="btn btn-sm btn-danger"
                                  onClick={() => handleDelete(user.id, user.username)}
                                  disabled={user.id === currentUser.id}
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}

        {/* Staff Tab */}
        {activeTab === 'staff' && (
          <>
            {/* Action buttons */}
            <div className="user-management-actions">
              <button
                className="btn btn-primary"
                onClick={() => {
                  setShowCreateStaffForm(!showCreateStaffForm);
                  setMessage(null);
                }}
              >
                {showCreateStaffForm ? 'Cancel' : 'Create New Staff'}
              </button>
              <button className="btn btn-secondary" onClick={loadStaff}>
                Refresh List
              </button>
            </div>

            {/* Create staff form */}
            {showCreateStaffForm && (
              <div className="create-user-form">
                <h3>Create New Staff</h3>
                <form onSubmit={handleCreateStaff}>
                  <div className="form-group">
                    <label>Name *</label>
                    <input
                      type="text"
                      value={createStaffForm.name}
                      onChange={(e) => setCreateStaffForm({ ...createStaffForm, name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Employee ID *</label>
                    <input
                      type="text"
                      value={createStaffForm.employee_id}
                      onChange={(e) => setCreateStaffForm({ ...createStaffForm, employee_id: e.target.value })}
                      placeholder="e.g., EMP004"
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Phone (Optional)</label>
                    <input
                      type="tel"
                      value={createStaffForm.phone}
                      onChange={(e) => setCreateStaffForm({ ...createStaffForm, phone: e.target.value })}
                      placeholder="e.g., +852 9123 4567"
                    />
                  </div>
                  <div className="form-actions">
                    <button type="submit" className="btn btn-primary">
                      Create
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        setShowCreateStaffForm(false);
                        setCreateStaffForm({
                          name: '',
                          employee_id: '',
                          phone: ''
                        });
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              </div>
            )}

            <div className="user-list">
              <h3>Staff List ({staff.length})</h3>
              {loading ? (
                <div className="loading">Loading...</div>
              ) : staff.length === 0 ? (
                <div className="empty-state">No staff found</div>
              ) : (
                <table className="user-table">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Name</th>
                      <th>Employee ID</th>
                      <th>Phone</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {staff.map((s) => (
                      <tr key={s.id}>
                        <td>{s.id}</td>
                        <td>{s.name}</td>
                        <td>{s.employee_id}</td>
                        <td>{s.phone || '-'}</td>
                        <td>
                          <span className={`status-badge ${s.status === 'available' ? 'active' : s.status === 'busy' ? 'warning' : 'inactive'}`}>
                            {s.status === 'available' ? 'Available' : s.status === 'busy' ? 'Busy' : 'Offline'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}

        {/* Footer actions */}
        <div className="user-management-footer">
          <button className="btn btn-secondary" onClick={() => navigate('/')}>
            Back to Home
          </button>
        </div>
      </div>
    </div>
  );
};

export default UserManagement;
