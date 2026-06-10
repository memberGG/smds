// Location type
export interface Location {
  lat: number;
  lng: number;
}

// User type
export interface User {
  id: number;
  username: string;
  email: string;
  role: 'admin' | 'operator';
  created_at: string;
  is_active: boolean;
}

// Staff type
export interface Staff {
  id: number;
  name: string;
  employee_id: string;
  phone?: string;
  email?: string;
  status: 'available' | 'busy' | 'offline';
  current_location?: Location;
  created_at: string;
}

// Task type
export interface Task {
  id: number;
  title: string;
  description?: string;
  location: Location;
  staff_id?: number;
  assigned_by: number;
  status: 'pending' | 'assigned' | 'in_progress' | 'completed' | 'cancelled';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  created_at: string;
  assigned_at?: string;
  completed_at?: string;
  metadata?: any;
}

// Congestion data type
export interface CongestionData {
  location: Location;
  area_name?: string;
  person_count: number;
  vehicle_count: number;
  congestion_level: number; // 0-100
  level_text: 'low' | 'medium' | 'high' | 'critical';
  color: 'green' | 'yellow' | 'orange' | 'red';
  timestamp: string;
}

// Heatmap data point
export interface HeatmapPoint {
  lat: number;
  lng: number;
  intensity: number; // 0-1
  congestion_level: number;
  avg_person_count?: number;
  avg_vehicle_count?: number;
}

// Statistics type
export interface Statistics {
  tasks: {
    total: number;
    pending: number;
    in_progress: number;
    completed: number;
  };
  staff: {
    total: number;
    available: number;
    busy: number;
    offline: number;
  };
  detections_24h: {
    total: number;
    person: number;
    vehicle: number;
  };
  current_congestion: {
    average_level: number;
  };
  timestamp: string;
}

// Detection result type
export interface DetectionObject {
  class: string;
  confidence: number;
  bbox: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  };
  location: Location;
  id: string;
  track_id?: number | null;
  _timestamp?: number;  // internal use: clean up stale detections
}

export interface DetectionResult {
  camera_id: number;
  detections: {
    person?: number;
    car?: number;
    bus?: number;
    truck?: number;
    motorcycle?: number;
    bicycle?: number;
    [key: string]: number | undefined;
  };
  detection_objects?: DetectionObject[];  // per-object detail list
  total_detections: number;
  congestion?: CongestionData;
  location?: Location;
  timestamp: string;
}

// WebSocket event types
export interface WebSocketEvents {
  staff_location_update: Staff;
  task_dispatch: Task;
  task_dispatched: Task;
  task_updated: Task;
  task_deleted: { task_id: number };
  detection_update: DetectionResult;
  congestion_alert: {
    type: 'congestion';
    level: string;
    congestion_level: number;
    location: Location;
    person_count: number;
    vehicle_count: number;
    timestamp: string;
    message: string;
  };
}

// ==================== AI Analytics Types ====================

export type AiEventSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface AiEvent {
  id: string;
  type: 'detection' | 'task';
  timestamp: string;
  description: string;
  severity: AiEventSeverity;
  congestion_level?: number;
  person_count?: number;
  vehicle_count?: number;
  task_id?: number;
  task_status?: string;
}

export interface AiEventsResponse {
  events: AiEvent[];
  count: number;
  generated_at: string;
}

export interface ChartPoint {
  time: string;
  count: number;
  predicted: boolean;
}

export interface PredictionResponse {
  has_data: boolean;
  is_demo: boolean;
  current_count: number;
  predicted_next: number;
  trend: 'increasing' | 'decreasing' | 'stable';
  slope: number;
  r2: number;
  data_points: number;
  chart_data: ChartPoint[];
  ai_description: string;
}

// API response types
export interface ApiResponse<T = any> {
  message?: string;
  error?: string;
  data?: T;
}

// Login response
export interface LoginResponse {
  message: string;
  access_token: string;
  user: User;
}
