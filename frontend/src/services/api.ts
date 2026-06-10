import axios, { AxiosInstance } from 'axios';
import type { 
  User, Staff, Task, Statistics, 
  HeatmapPoint, LoginResponse, ApiResponse,
  AiEventsResponse, PredictionResponse
} from '../types';

const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5001';

class ApiService {
  private api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: API_BASE_URL,
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Request interceptor — attach JWT auth token
    this.api.interceptors.request.use(
      (config) => {
        const token = localStorage.getItem('access_token');
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor — handle errors
    this.api.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response?.status === 401) {
          // Token expired — clear and redirect to login
          localStorage.removeItem('access_token');
          localStorage.removeItem('user');
          window.location.href = '/login';
        }
        return Promise.reject(error);
      }
    );
  }

  // ========== Auth API ==========
  async login(username: string, password: string): Promise<LoginResponse> {
    const response = await this.api.post<LoginResponse>('/api/auth/login', {
      username,
      password,
    });
    return response.data;
  }

  async getCurrentUser(): Promise<User> {
    const response = await this.api.get<User>('/api/auth/me');
    return response.data;
  }

  async logout(): Promise<void> {
    await this.api.post('/api/auth/logout');
  }

  // ========== User Management API ==========
  async getAllUsers(): Promise<User[]> {
    const response = await this.api.get<User[]>('/api/users');
    return response.data;
  }

  async createUser(data: {
    username: string;
    password: string;
    role: 'admin' | 'operator';
    email?: string; // optional
  }): Promise<User> {
    const response = await this.api.post<ApiResponse>('/api/users', data);
    return (response.data as any).user;
  }

  async updateUser(id: number, data: {
    username?: string;
    email?: string;
    role?: 'admin' | 'operator';
    password?: string;
    is_active?: boolean;
  }): Promise<User> {
    const response = await this.api.put<ApiResponse>(`/api/users/${id}`, data);
    return (response.data as any).user;
  }

  async deleteUser(id: number): Promise<void> {
    await this.api.delete(`/api/users/${id}`);
  }

  // ========== Staff API ==========
  async getAllStaff(): Promise<Staff[]> {
    const response = await this.api.get<Staff[]>('/api/staff');
    return response.data;
  }

  async getStaff(id: number): Promise<Staff> {
    const response = await this.api.get<Staff>(`/api/staff/${id}`);
    return response.data;
  }

  async createStaff(data: Partial<Staff>): Promise<Staff> {
    const response = await this.api.post<ApiResponse>('/api/staff', data);
    return (response.data as any).staff;
  }

  async updateStaff(id: number, data: Partial<Staff>): Promise<Staff> {
    const response = await this.api.put<ApiResponse>(`/api/staff/${id}`, data);
    return (response.data as any).staff;
  }

  async deleteStaff(id: number): Promise<void> {
    await this.api.delete(`/api/staff/${id}`);
  }

  async updateStaffLocation(
    staffId: number,
    lat: number,
    lng: number,
    accuracy?: number
  ): Promise<void> {
    await this.api.post(`/api/staff/${staffId}/location`, {
      lat,
      lng,
      accuracy,
    });
  }

  // ========== Task API ==========
  async getAllTasks(filters?: { status?: string; staff_id?: number }): Promise<Task[]> {
    const response = await this.api.get<Task[]>('/api/events/tasks', { params: filters });
    return response.data;
  }

  async getTask(id: number): Promise<Task> {
    const response = await this.api.get<Task>(`/api/events/tasks/${id}`);
    return response.data;
  }

  async createTask(data: {
    title: string;
    description?: string;
    location: { lat: number; lng: number };
    staff_id?: number;
    priority?: string;
  }): Promise<Task> {
    const response = await this.api.post<ApiResponse>('/api/events/tasks', data);
    return (response.data as any).task;
  }

  async updateTask(id: number, data: Partial<Task>): Promise<Task> {
    const response = await this.api.put<ApiResponse>(`/api/events/tasks/${id}`, data);
    return (response.data as any).task || response.data;
  }

  async deleteTask(id: number): Promise<void> {
    await this.api.delete(`/api/events/tasks/${id}`);
  }

  // ========== Analytics API ==========
  async getStatistics(): Promise<Statistics> {
    const response = await this.api.get<Statistics>('/api/analytics/statistics');
    return response.data;
  }

  async getCongestionData(minutes: number = 10): Promise<HeatmapPoint[]> {
    const response = await this.api.get<HeatmapPoint[]>('/api/analytics/congestion', {
      params: { minutes },
    });
    return response.data;
  }

  async getDetections(filters?: {
    camera_id?: number;
    type?: string;
    minutes?: number;
    limit?: number;
  }): Promise<any[]> {
    const response = await this.api.get('/api/analytics/detections', { params: filters });
    return response.data;
  }

  // ========== AI Analytics API ==========
  async getAiEvents(limit: number = 10): Promise<AiEventsResponse> {
    const response = await this.api.get<AiEventsResponse>('/api/ai/events', {
      params: { limit },
    });
    return response.data;
  }

  async getCrowdPrediction(minutes: number = 30): Promise<PredictionResponse> {
    const response = await this.api.get<PredictionResponse>('/api/ai/predict', {
      params: { minutes },
    });
    return response.data;
  }

  // ========== CCTV Playback API ==========
  async getCameras(): Promise<any[]> {
    const response = await this.api.get('/api/playback/cameras');
    return response.data;
  }

  async getRecordings(date: string, cameraId: number): Promise<any[]> {
    const response = await this.api.get('/api/playback/recordings', {
      params: { date, camera_id: cameraId },
    });
    return response.data;
  }

  getPlaybackStreamUrl(recordingId: number): string {
    return `${API_BASE_URL}/api/playback/stream/${recordingId}`;
  }
}

export const apiService = new ApiService();
export default apiService;
