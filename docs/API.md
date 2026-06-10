# API Reference

Smart Monitoring & Dispatch System — RESTful API Documentation

**Base URL**: `http://localhost:5001`

---

## Authentication

All protected endpoints require a JWT token in the request header:

```
Authorization: Bearer <access_token>
```

---

### POST /api/auth/login

Authenticate a user (web console operator) and obtain a JWT access token.

**Request body**:
```json
{
  "username": "string",
  "password": "string"
}
```

**Response**:
```json
{
  "message": "Login successful",
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": 1,
    "username": "admin",
    "role": "admin"
  }
}
```

**Error responses**: `400 Missing fields`, `401 Invalid credentials`

---

### POST /api/auth/staff-login

Authenticate a field staff member (mobile app) using their staff ID.

**Request body**:
```json
{
  "staff_id": 1
}
```

**Response**:
```json
{
  "access_token": "...",
  "staff": {
    "id": 1,
    "name": "Alex Chan",
    "employee_id": "EMP001",
    "status": "available"
  }
}
```

---

### POST /api/auth/logout

Invalidate the current session (client-side token discard).

**Headers**: `Authorization: Bearer <token>`

**Response**: `{ "message": "Logged out successfully" }`

---

## Staff Management

### GET /api/staff

Return a list of all staff members.

**Headers**: `Authorization: Bearer <token>`

**Response**:
```json
[
  {
    "id": 1,
    "name": "Alex Chan",
    "employee_id": "EMP001",
    "phone": "+852 9123 4567",
    "email": "alex.chan@example.com",
    "status": "available",
    "current_location": { "lat": 22.3193, "lng": 114.1694 }
  }
]
```

---

### GET /api/staff/{id}

Return a single staff member by ID.

**Response**: Staff object (same schema as above) or `404 Not found`

---

### PUT /api/staff/{id}/location

Update a staff member's current GPS position (called by the mobile app).

**Request body**:
```json
{
  "lat": 22.3193,
  "lng": 114.1694
}
```

**Response**: `{ "message": "Location updated" }`

---

### PUT /api/staff/{id}/status

Update a staff member's availability status.

**Request body**:
```json
{
  "status": "available" | "busy" | "offline"
}
```

**Response**: `{ "message": "Status updated", "status": "busy" }`

---

## Task Management

### GET /api/tasks

Return all dispatch tasks. Supports optional `staff_id` query parameter to filter by assigned staff.

**Query parameters**:
- `staff_id` (optional): return only tasks assigned to this staff ID
- `status` (optional): filter by status (`pending`, `in_progress`, `completed`)

**Response**:
```json
[
  {
    "id": 1,
    "title": "Crowd surge at Gate A",
    "description": "Dispatch for inspection",
    "location": { "lat": 22.3193, "lng": 114.1694 },
    "staff_id": 1,
    "status": "pending",
    "priority": "high",
    "created_at": "2024-01-01T10:00:00"
  }
]
```

---

### POST /api/tasks

Create a new dispatch task.

**Headers**: `Authorization: Bearer <token>`

**Request body**:
```json
{
  "title": "string",
  "description": "string (optional)",
  "location": { "lat": 22.3193, "lng": 114.1694 },
  "staff_id": 1,
  "priority": "low" | "normal" | "high" | "urgent"
}
```

**Response**: Created task object with `id`

---

### GET /api/tasks/{id}

Return a single task by ID.

---

### PUT /api/tasks/{id}/status

Update the status of a task (used by the mobile app when staff accepts or completes a task).

**Request body**:
```json
{
  "status": "pending" | "in_progress" | "completed" | "cancelled"
}
```

**Response**: Updated task object

---

## Analytics

### POST /api/analytics/detections

Push a detection result from the YOLO handler to the backend. Called internally by `video_stream_handler.py`.

**Request body**:
```json
{
  "camera_id": 1,
  "detections": { "person": 5, "car": 2 },
  "detection_objects": [
    {
      "id": "1_person_3",
      "class": "person",
      "confidence": 0.82,
      "location": { "lat": 22.3193, "lng": 114.1694 },
      "track_id": 3
    }
  ],
  "total_detections": 7,
  "congestion": {
    "congestion_level": 45,
    "level_text": "medium",
    "person_count": 5,
    "vehicle_count": 2
  },
  "location": { "lat": 22.3193, "lng": 114.1694 },
  "timestamp": "2024-01-01T10:00:00Z"
}
```

**Response**: `{ "message": "Detection data received" }`

> This endpoint also triggers a `detection_update` WebSocket broadcast to all clients in the `control_room`.

---

### GET /api/analytics/detections

Return recent detection history (last N events).

**Query parameters**:
- `limit` (optional, default 50): number of records to return
- `camera_id` (optional): filter by camera

---

### GET /api/analytics/crowd-prediction

Return the current AI crowd flow prediction (OLS linear regression).

**Response**:
```json
{
  "current_count": 12,
  "predicted_count": 15,
  "trend": "Increasing",
  "slope": 1.2,
  "r_squared": 0.87,
  "description": "Zone A: 12 persons detected. Congestion 45/100 (Moderate) — crowd level rising. Increase monitoring frequency."
}
```

---

### GET /api/analytics/heatmap

Return heatmap data points for the web console heat layer.

**Response**:
```json
[
  { "lat": 22.3193, "lng": 114.1694, "weight": 0.75 }
]
```

---

### GET /api/analytics/events

Return recent AI-generated event descriptions.

**Response**:
```json
[
  {
    "id": 1,
    "type": "crowd_alert",
    "severity": "high",
    "description": "Zone A: 28 persons detected. Congestion 65/100 (High) — crowd level rising. Dispatch staff for inspection.",
    "location": { "lat": 22.3193, "lng": 114.1694 },
    "camera_id": 1,
    "timestamp": "2024-01-01T10:00:00Z"
  }
]
```

---

## Video Streaming

### GET /api/video/stream/{camera_id}

MJPEG live video stream for a specific camera. Load in an `<img>` tag in the browser.

```
<img src="http://localhost:5001/api/video/stream/1" />
```

The stream is updated whenever the YOLO handler pushes a new annotated frame.

---

### POST /api/video/push_frame

Push an annotated JPEG frame from the YOLO handler to the backend frame store.

**Request body**:
```json
{
  "camera_id": 1,
  "frame": "<base64-encoded JPEG string>"
}
```

**Response**: `{ "message": "Frame received" }`

---

### GET /api/video/active_cameras

Return a list of camera IDs that have pushed a frame in the last 30 seconds.

**Response**: `{ "cameras": [1, 2] }`

---

## WebSocket Events

Connect to `ws://localhost:5001` using Socket.IO.

### Client → Server

| Event | Payload | Description |
|---|---|---|
| `join_control_room` | `{}` | Join the `control_room` broadcast room |
| `leave_control_room` | `{}` | Leave the `control_room` broadcast room |
| `update_staff_location` | `{ staff_id, lat, lng }` | Report staff GPS position |

### Server → Client

| Event | Payload | Description |
|---|---|---|
| `detection_update` | Detection data object | Fired on every YOLO detection result |
| `staff_location_update` | `{ staff_id, lat, lng, timestamp }` | Broadcast whenever a staff member moves |
| `task_update` | Task object | Fired when a task is created or its status changes |
| `connection_response` | `{ status: "connected" }` | Confirmation on successful socket connection |

#### `detection_update` payload schema

```json
{
  "camera_id": 1,
  "location": { "lat": 22.3193, "lng": 114.1694 },
  "detections": { "person": 5, "car": 2 },
  "detection_objects": [ /* array of DetectionObject */ ],
  "total_detections": 7,
  "congestion_level": 45,
  "timestamp": "2024-01-01T10:00:00Z"
}
```

---

## Default Credentials

| Account | Username | Password | Role |
|---|---|---|---|
| Admin | `admin` | `admin123` | admin |
| Operator | `operator` | `operator123` | operator |

---

## Error Response Format

All errors follow a consistent JSON format:

```json
{
  "error": "Human-readable error message"
}
```

Common HTTP status codes: `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `500 Internal Server Error`
