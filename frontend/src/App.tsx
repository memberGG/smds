import React, { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import './App.css';
import MapView from './components/Map/MapView';
import Dashboard from './components/Dashboard/Dashboard';
import StaffPanel from './components/Dispatch/StaffList';
import TaskList from './components/Dispatch/TaskList';
import Login from './components/Auth/Login';
import UserManagement from './components/Auth/UserManagement';
import PlaybackView from './components/Playback/PlaybackView';
import AIPanel from './components/AI/AIPanel';
import LiveFeed from './components/LiveFeed/LiveFeed';
import { WebSocketProvider } from './services/websocket';
import { AuthProvider, useAuth } from './services/auth';

// Main dashboard component
function MainDashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showLiveFeed, setShowLiveFeed] = useState(false);

  return (
    <WebSocketProvider>
      <div className="app">
        {/* Top navigation bar */}
        <header className="app-header">
          <div className="header-left">
            <h1>Smart Monitoring & Dispatch System</h1>
          </div>
          <div className="header-right">
            <button
              className="btn-header-text btn-live-feed"
              title="Live YOLO Monitor"
              onClick={() => setShowLiveFeed(true)}
            >
              🎥 Live Monitor
            </button>
            <button 
              className="btn-header-text" 
              title="CCTV Playback"
              onClick={() => navigate('/playback')}
            >
              CCTV Playback
            </button>
            {user?.role === 'admin' && (
              <>
                <button 
                  className="btn-header-text" 
                  title="Account Management"
                  onClick={() => navigate('/user-management')}
                >
                  Account Management
                </button>
              </>
            )}
            <button className="btn-icon" title="Notifications">
              Notifications
            </button>
            <button className="btn-icon" title="Settings">
              Settings
            </button>
          </div>
        </header>

        <div className="app-body">
          {/* Left sidebar */}
          <aside className={`sidebar ${sidebarOpen ? 'open' : 'closed'}`}>
            <button 
              className="sidebar-toggle"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              {sidebarOpen ? '<' : '>'}
            </button>
            
            {sidebarOpen && (
              <div className="sidebar-content">
                {/* Statistics dashboard */}
                <section className="sidebar-section">
                  <h3>Real-time Statistics</h3>
                  <Dashboard />
                </section>

                {/* AI Analytics Panel */}
                <section className="sidebar-section">
                  <AIPanel />
                </section>

                {/* Staff list */}
                <section className="sidebar-section">
                  <h3>Staff Status</h3>
                  <StaffPanel />
                </section>

                {/* Task management */}
                <section className="sidebar-section">
                  <TaskList />
                </section>
              </div>
            )}
          </aside>

          {/* Main map area */}
          <main className="main-content">
            <MapView />
          </main>
        </div>
      </div>

      {showLiveFeed && <LiveFeed onClose={() => setShowLiveFeed(false)} />}
    </WebSocketProvider>
  );
}

// Protected route component
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="spinner"></div>
        <p>Loading...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

// Main application content
function AppContent() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/user-management"
        element={
          <ProtectedRoute>
            <UserManagement />
          </ProtectedRoute>
        }
      />
      <Route
        path="/playback"
        element={
          <ProtectedRoute>
            <PlaybackView />
          </ProtectedRoute>
        }
      />
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <MainDashboard />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
