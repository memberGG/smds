import os
import threading
import base64
import time
from flask import Flask, request, jsonify, Response
from flask_cors import CORS
from flask_socketio import SocketIO, emit
from flask_sqlalchemy import SQLAlchemy
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
from datetime import datetime, timedelta
import bcrypt

# ==================== Live Video Frame Store ====================
# Keyed by camera_id (int) -> latest JPEG bytes
_frame_lock = threading.Lock()
_latest_frames: dict = {}
_frame_timestamps: dict = {}  # camera_id -> datetime of last push

# ==================== Camera label cache ====================
# Loaded lazily from backend/cameras.json
_camera_label_cache: dict = {}
_camera_label_loaded = False


def _load_camera_labels():
    """Load camera_id -> label mapping from cameras.json (one-time)."""
    global _camera_label_loaded
    if _camera_label_loaded:
        return
    _camera_label_loaded = True
    try:
        import json as _json
        cfg_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cameras.json')
        if os.path.isfile(cfg_path):
            with open(cfg_path, 'r') as f:
                data = _json.load(f)
            for cam in data:
                if 'camera_id' in cam:
                    _camera_label_cache[int(cam['camera_id'])] = cam.get('label', f"Zone {cam['camera_id']}")
    except Exception as e:
        print(f"[CameraLabel] Failed to load cameras.json: {e}")


def _resolve_camera_area_name(camera_id) -> str:
    """Return human-readable area name for a camera_id."""
    _load_camera_labels()
    if camera_id in _camera_label_cache:
        return _camera_label_cache[camera_id]
    return f"Zone {camera_id}"

# Initialise Flask app
app = Flask(__name__)

# Configuration
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'dev-secret-key')
app.config['JWT_SECRET_KEY'] = os.environ.get('JWT_SECRET_KEY', 'jwt-secret-key')
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///smart_dispatch.db'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(days=7)

# Initialise extensions
db = SQLAlchemy(app)
jwt = JWTManager(app)
socketio = SocketIO(app, cors_allowed_origins="*", async_mode='threading')
CORS(app, resources={r"/*": {"origins": "*"}})

# ==================== Database Models ====================

class User(db.Model):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=True)  # now optional
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), default='operator')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    is_active = db.Column(db.Boolean, default=True)
    
    def set_password(self, password):
        self.password_hash = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')
    
    def check_password(self, password):
        return bcrypt.checkpw(password.encode('utf-8'), self.password_hash.encode('utf-8'))
    
    def to_dict(self):
        return {
            'id': self.id,
            'username': self.username,
            'email': self.email,
            'role': self.role,
            'is_active': self.is_active
        }

class Staff(db.Model):
    __tablename__ = 'staff'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    employee_id = db.Column(db.String(50), unique=True, nullable=False)
    phone = db.Column(db.String(20))
    status = db.Column(db.String(20), default='available')
    current_lat = db.Column(db.Float)
    current_lng = db.Column(db.Float)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    def to_dict(self):
        location = None
        if self.current_lat and self.current_lng:
            location = {'lat': self.current_lat, 'lng': self.current_lng}
        return {
            'id': self.id,
            'name': self.name,
            'employee_id': self.employee_id,
            'phone': self.phone,
            'status': self.status,
            'current_location': location,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class DispatchTask(db.Model):
    __tablename__ = 'dispatch_tasks'
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    description = db.Column(db.Text)
    location_lat = db.Column(db.Float, nullable=False)
    location_lng = db.Column(db.Float, nullable=False)
    staff_id = db.Column(db.Integer, db.ForeignKey('staff.id'))
    assigned_by = db.Column(db.Integer, db.ForeignKey('users.id'))
    status = db.Column(db.String(20), default='pending')
    priority = db.Column(db.String(20), default='normal')
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    assigned_at = db.Column(db.DateTime)
    completed_at = db.Column(db.DateTime)
    
    def to_dict(self):
        return {
            'id': self.id,
            'title': self.title,
            'description': self.description,
            'location': {'lat': self.location_lat, 'lng': self.location_lng},
            'staff_id': self.staff_id,
            'assigned_by': self.assigned_by,
            'status': self.status,
            'priority': self.priority,
            'created_at': self.created_at.isoformat() if self.created_at else None,
            'assigned_at': self.assigned_at.isoformat() if self.assigned_at else None,
            'completed_at': self.completed_at.isoformat() if self.completed_at else None
        }

class Camera(db.Model):
    """CCTV Camera"""
    __tablename__ = 'cameras'
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    location_lat = db.Column(db.Float)
    location_lng = db.Column(db.Float)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    def to_dict(self):
        return {
            'id': self.id,
            'name': self.name,
            'location': {'lat': self.location_lat, 'lng': self.location_lng} if self.location_lat and self.location_lng else None,
            'is_active': self.is_active,
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class VideoRecording(db.Model):
    """Video Recording for Playback"""
    __tablename__ = 'video_recordings'
    id = db.Column(db.Integer, primary_key=True)
    camera_id = db.Column(db.Integer, db.ForeignKey('cameras.id'), nullable=False)
    start_time = db.Column(db.DateTime, nullable=False)
    end_time = db.Column(db.DateTime, nullable=False)
    file_path = db.Column(db.String(500))
    thumbnail_path = db.Column(db.String(500))
    duration = db.Column(db.Integer)  # Duration in seconds
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    camera = db.relationship('Camera', backref='recordings')
    
    def to_dict(self):
        return {
            'id': self.id,
            'camera_id': self.camera_id,
            'camera_name': self.camera.name if self.camera else None,
            'start_time': self.start_time.isoformat() if self.start_time else None,
            'end_time': self.end_time.isoformat() if self.end_time else None,
            'file_path': self.file_path,
            'thumbnail': self.thumbnail_path,
            'duration': self.duration or (int((self.end_time - self.start_time).total_seconds()) if self.end_time and self.start_time else 0),
            'created_at': self.created_at.isoformat() if self.created_at else None
        }

class DetectionEvent(db.Model):
    """Detection event log entry"""
    __tablename__ = 'detection_events'
    
    id = db.Column(db.Integer, primary_key=True)
    camera_id = db.Column(db.Integer, nullable=False)
    detection_type = db.Column(db.String(20), nullable=False)
    count = db.Column(db.Integer, default=1)
    confidence = db.Column(db.Float)
    location_lat = db.Column(db.Float)
    location_lng = db.Column(db.Float)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow, index=True)
    
    def to_dict(self):
        return {
            'id': self.id,
            'camera_id': self.camera_id,
            'detection_type': self.detection_type,
            'count': self.count,
            'confidence': self.confidence,
            'location': {'lat': self.location_lat, 'lng': self.location_lng} if self.location_lat else None,
            'timestamp': self.timestamp.isoformat() if self.timestamp else None
        }

class CongestionData(db.Model):
    """Congestion data"""
    __tablename__ = 'congestion_data'
    
    id = db.Column(db.Integer, primary_key=True)
    lat = db.Column(db.Float, nullable=False)
    lng = db.Column(db.Float, nullable=False)
    area_name = db.Column(db.String(100))
    person_count = db.Column(db.Integer, default=0)
    vehicle_count = db.Column(db.Integer, default=0)
    congestion_level = db.Column(db.Integer, default=0)
    timestamp = db.Column(db.DateTime, default=datetime.utcnow, index=True)
    
    def to_dict(self):
        return {
            'id': self.id,
            'location': {'lat': self.lat, 'lng': self.lng},
            'area_name': self.area_name,
            'person_count': self.person_count,
            'vehicle_count': self.vehicle_count,
            'congestion_level': self.congestion_level,
            'timestamp': self.timestamp.isoformat() if self.timestamp else None
        }

# ==================== API Routes ====================

@app.route('/')
def index():
    return {'message': 'Smart Monitoring & Dispatch System API', 'version': '1.0.0'}, 200

@app.route('/health')
def health():
    return {'status': 'healthy'}, 200

# Auth / User Management API
@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.get_json()
    if not data or not data.get('username') or not data.get('password'):
        return jsonify({'error': 'Missing username or password'}), 400
    
    user = User.query.filter_by(username=data['username']).first()
    if not user or not user.check_password(data['password']):
        return jsonify({'error': 'Invalid username or password'}), 401
    
    access_token = create_access_token(identity=user.id)
    return jsonify({
        'message': 'Login successful',
        'access_token': access_token,
        'user': user.to_dict()
    }), 200


@app.route('/api/login', methods=['POST'])
def api_login():
    """Alias for /api/auth/login — compatibility endpoint."""
    data = request.get_json()
    if not data or not data.get('username') or not data.get('password'):
        return jsonify({'status': 'error', 'message': 'Missing username or password'}), 400

    user = User.query.filter_by(username=data['username']).first()
    if not user or not user.check_password(data['password']):
        return jsonify({'status': 'error', 'message': 'Invalid username or password'}), 401

    return jsonify({
        'status': 'success',
        'message': 'Login successful',
        'user': {
            'id': user.id,
            'name': user.username,
            'username': user.username,
            'role': user.role,
        }
    }), 200

@app.route('/api/auth/staff-token', methods=['POST'])
def staff_token():
    """Staff login using staff_id — returns JWT for mobile app."""
    data = request.get_json()
    if not data or data.get('staff_id') is None:
        return jsonify({'error': 'Missing staff_id'}), 400
    staff_id = int(data['staff_id'])
    staff = Staff.query.get(staff_id)
    if not staff:
        return jsonify({'error': 'Staff not found'}), 404
    token = create_access_token(identity=f'staff_{staff_id}')
    return jsonify({
        'message': 'Login successful',
        'access_token': token,
        'staff_id': staff_id,
        'staff': staff.to_dict()
    }), 200

@app.route('/api/auth/me', methods=['GET'])
@jwt_required()
def get_current_user():
    user_id = get_jwt_identity()
    user = User.query.get(user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    return jsonify(user.to_dict()), 200


@app.route('/api/auth/logout', methods=['POST'])
@jwt_required(optional=True)
def logout():
    """JWT is stateless; client should discard its token. This endpoint confirms logout."""
    return jsonify({'message': 'Logged out successfully'}), 200


@app.route('/api/users', methods=['GET'])
@jwt_required()
def list_users():
    """Admin: Get all users list"""
    current_user_id = get_jwt_identity()
    current_user = User.query.get(current_user_id)
    if not current_user or current_user.role != 'admin':
        return jsonify({'error': 'Permission denied'}), 403
    
    users = User.query.order_by(User.id.asc()).all()
    return jsonify([u.to_dict() for u in users]), 200


@app.route('/api/users', methods=['POST'])
@jwt_required()
def create_user():
    """Admin: Create admin or operator account"""
    current_user_id = get_jwt_identity()
    current_user = User.query.get(current_user_id)
    if not current_user or current_user.role != 'admin':
        return jsonify({'error': 'Permission denied'}), 403
    
    data = request.get_json() or {}
    username = data.get('username')
    email = data.get('email')  # Optional
    password = data.get('password')
    role = data.get('role', 'operator')
    
    if not username or not password:
        return jsonify({'error': 'Missing required fields (username and password)'}), 400
    
    if role not in ('admin', 'operator'):
        return jsonify({'error': 'Role must be admin or operator'}), 400
    
    # Uniqueness check
    if User.query.filter_by(username=username).first():
        return jsonify({'error': 'Username already exists'}), 400
    
    # Auto-generate email if not provided
    if not email:
        email = f"{username}@system.local"
    
    # Check if email is already used (if provided)
    if email and User.query.filter_by(email=email).first():
        return jsonify({'error': 'Email already in use'}), 400
    
    user = User(username=username, email=email, role=role)
    user.set_password(password)
    
    db.session.add(user)
    db.session.commit()
    
    return jsonify({
        'message': 'User created successfully',
        'user': user.to_dict()
    }), 201


@app.route('/api/users/<int:user_id>', methods=['PUT'])
@jwt_required()
def update_user(user_id):
    """Admin: Update user information"""
    current_user_id = get_jwt_identity()
    current_user = User.query.get(current_user_id)
    if not current_user or current_user.role != 'admin':
        return jsonify({'error': 'Permission denied'}), 403
    
    user = User.query.get(user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    data = request.get_json() or {}
    
    # Update username
    if 'username' in data:
        new_username = data['username']
        if new_username and new_username != user.username:
            if User.query.filter_by(username=new_username).first():
                return jsonify({'error': 'Username already exists'}), 400
            user.username = new_username
    
    # Update email
    if 'email' in data:
        new_email = data['email']
        if new_email and new_email != user.email:
            if User.query.filter_by(email=new_email).first():
                return jsonify({'error': 'Email already in use'}), 400
            user.email = new_email
    
    # Update role (cannot modify own role)
    if 'role' in data:
        if user_id == current_user_id:
            return jsonify({'error': 'Cannot modify your own role'}), 400
        new_role = data['role']
        if new_role in ('admin', 'operator'):
            user.role = new_role
        else:
            return jsonify({'error': 'Role must be admin or operator'}), 400
    
    # Update password
    if 'password' in data and data['password']:
        if len(data['password']) < 6:
            return jsonify({'error': 'Password must be at least 6 characters'}), 400
        user.set_password(data['password'])
    
    # Update status
    if 'is_active' in data:
        user.is_active = data['is_active']
    
    db.session.commit()
    
    return jsonify({
        'message': 'User updated successfully',
        'user': user.to_dict()
    }), 200


@app.route('/api/users/<int:user_id>', methods=['DELETE'])
@jwt_required()
def delete_user(user_id):
    """Admin: Delete user"""
    current_user_id = get_jwt_identity()
    current_user = User.query.get(current_user_id)
    if not current_user or current_user.role != 'admin':
        return jsonify({'error': 'Permission denied'}), 403
    
    user = User.query.get(user_id)
    if not user:
        return jsonify({'error': 'User not found'}), 404
    
    # Cannot delete self
    if user_id == current_user_id:
        return jsonify({'error': 'Cannot delete your own account'}), 400
    
    # Cannot delete last admin
    if user.role == 'admin':
        admin_count = User.query.filter_by(role='admin', is_active=True).count()
        if admin_count <= 1:
            return jsonify({'error': 'Cannot delete the last admin'}), 400
    
    db.session.delete(user)
    db.session.commit()
    
    return jsonify({'message': 'User deleted successfully'}), 200

# Staff API
@app.route('/api/staff', methods=['GET'])
@jwt_required()
def get_all_staff():
    staff_list = Staff.query.all()
    return jsonify([s.to_dict() for s in staff_list]), 200


@app.route('/api/staff', methods=['POST'])
@jwt_required()
def create_staff():
    """Admin: create a new staff record."""
    current_user_id = get_jwt_identity()
    current_user = User.query.get(current_user_id)
    if not current_user or current_user.role != 'admin':
        return jsonify({'error': 'Permission denied'}), 403
    
    data = request.get_json() or {}
    name = data.get('name')
    employee_id = data.get('employee_id')
    phone = data.get('phone')
    
    if not name or not employee_id:
        return jsonify({'error': 'Missing required fields'}), 400
    
    if Staff.query.filter_by(employee_id=employee_id).first():
        return jsonify({'error': 'Employee ID already exists'}), 400
    
    staff = Staff(
        name=name,
        employee_id=employee_id,
        phone=phone,
        status='available'
    )
    db.session.add(staff)
    db.session.commit()
    
    return jsonify({
        'message': 'Staff created successfully',
        'staff': staff.to_dict()
    }), 201

@app.route('/api/staff/<int:staff_id>', methods=['GET'])
@jwt_required()
def get_staff(staff_id):
    staff = Staff.query.get(staff_id)
    if not staff:
        return jsonify({'error': 'Staff not found'}), 404
    return jsonify(staff.to_dict()), 200

@app.route('/api/staff/<int:staff_id>/location', methods=['POST'])
@jwt_required(optional=True)
def update_staff_location(staff_id):
    staff = Staff.query.get(staff_id)
    if not staff:
        return jsonify({'error': 'Staff not found'}), 404
    
    data = request.get_json()
    if not data or 'lat' not in data or 'lng' not in data:
        return jsonify({'error': 'Missing location coordinates'}), 400
    
    staff.current_lat = data['lat']
    staff.current_lng = data['lng']
    # Preserve existing status unless explicitly changed
    # Only update status when explicitly provided
    if 'status' in data:
        if data['status'] in ('available', 'busy', 'offline'):
            staff.status = data['status']
    
    db.session.commit()
    
    # Broadcast location update
    socketio.emit('staff_location_update', staff.to_dict(), room='control_room')
    
    return jsonify({'message': 'Location updated', 'staff': staff.to_dict()}), 200

# Task API
@app.route('/api/events/tasks', methods=['GET'])
@jwt_required()
def get_all_tasks():
    identity = get_jwt_identity()
    staff_id = request.args.get('staff_id', type=int)
    if isinstance(identity, str) and identity.startswith('staff_'):
        staff_id = int(identity.split('_')[1])
    query = DispatchTask.query
    if staff_id:
        query = query.filter_by(staff_id=staff_id)
    tasks = query.order_by(DispatchTask.created_at.desc()).all()
    return jsonify([t.to_dict() for t in tasks]), 200

@app.route('/api/events/tasks', methods=['POST'])
@jwt_required()
def create_task():
    user_id = get_jwt_identity()
    data = request.get_json()
    
    if not data or not data.get('title') or not data.get('location'):
        return jsonify({'error': 'Missing required fields'}), 400
    
    task = DispatchTask(
        title=data['title'],
        description=data.get('description'),
        location_lat=data['location']['lat'],
        location_lng=data['location']['lng'],
        staff_id=data.get('staff_id'),
        assigned_by=user_id,
        priority=data.get('priority', 'normal'),
        status='pending' if not data.get('staff_id') else 'assigned'
    )
    
    # Set assigned_at when task is assigned to staff
    if data.get('staff_id'):
        task.assigned_at = datetime.utcnow()
        # Mark assigned staff as busy (was previously only updated on task PUT)
        assigned_staff = Staff.query.get(data['staff_id'])
        if assigned_staff:
            assigned_staff.status = 'busy'
    
    db.session.add(task)
    db.session.commit()
    
    # Notify control room (all operators)
    socketio.emit('task_dispatched', task.to_dict(), room='control_room')
    
    # Notify assigned staff member
    if data.get('staff_id'):
        socketio.emit('task_dispatch', task.to_dict(), room=f'staff_{data["staff_id"]}')
    
    return jsonify({'message': 'Task created successfully', 'task': task.to_dict()}), 201

@app.route('/api/events/tasks/<int:task_id>', methods=['GET'])
@jwt_required()
def get_task(task_id):
    """Get a single task by ID."""
    identity = get_jwt_identity()
    task = DispatchTask.query.get(task_id)
    if not task:
        return jsonify({'error': 'Task not found'}), 404
    if isinstance(identity, str) and identity.startswith('staff_'):
        sid = int(identity.split('_')[1])
        if task.staff_id != sid:
            return jsonify({'error': 'Not authorised to view this task'}), 403
    return jsonify(task.to_dict()), 200

@app.route('/api/events/tasks/<int:task_id>', methods=['PUT'])
@jwt_required()
def update_task(task_id):
    """Update task fields (partial update supported)."""
    identity = get_jwt_identity()
    task = DispatchTask.query.get(task_id)
    if not task:
        return jsonify({'error': 'Task not found'}), 404
    if isinstance(identity, str) and identity.startswith('staff_'):
        sid = int(identity.split('_')[1])
        if task.staff_id != sid:
            return jsonify({'error': 'Not authorised to update this task'}), 403
    data = request.get_json() or {}
    
    # Update title
    if 'title' in data:
        task.title = data['title']
    
    # Update description
    if 'description' in data:
        task.description = data['description']
    
    # Update location
    if 'location' in data:
        task.location_lat = data['location']['lat']
        task.location_lng = data['location']['lng']
    
    # Update priority
    if 'priority' in data:
        if data['priority'] in ('low', 'normal', 'high', 'urgent'):
            task.priority = data['priority']
    
    # Update status
    if 'status' in data:
        if data['status'] in ('pending', 'assigned', 'in_progress', 'completed', 'cancelled'):
            old_status = task.status
            task.status = data['status']
            
            # Set completed_at when task is completed
            if data['status'] == 'completed' and not task.completed_at:
                task.completed_at = datetime.utcnow()
                # Free up the staff member
                if task.staff_id:
                    staff = Staff.query.get(task.staff_id)
                    if staff:
                        staff.status = 'available'
    
    # Re-assign staff
    if 'staff_id' in data:
        old_staff_id = task.staff_id
        new_staff_id = data['staff_id'] if data['staff_id'] else None
        
        if old_staff_id != new_staff_id:
            # Release previous staff
            if old_staff_id:
                old_staff = Staff.query.get(old_staff_id)
                if old_staff:
                    old_staff.status = 'available'
            
            # Assign new staff
            task.staff_id = new_staff_id
            if new_staff_id:
                new_staff = Staff.query.get(new_staff_id)
                if new_staff:
                    new_staff.status = 'busy'
                task.status = 'assigned'
                if not task.assigned_at:
                    task.assigned_at = datetime.utcnow()
                # Notify newly assigned staff
                socketio.emit('task_dispatch', task.to_dict(), room=f'staff_{new_staff_id}')
            else:
                task.status = 'pending'
    
    db.session.commit()
    
    # Broadcast task update
    socketio.emit('task_updated', task.to_dict(), room='control_room')
    
    return jsonify({'message': 'Task updated successfully', 'task': task.to_dict()}), 200


@app.route('/api/events/tasks/<int:task_id>', methods=['DELETE'])
@jwt_required()
def delete_task(task_id):
    """Delete a task."""
    task = DispatchTask.query.get(task_id)
    if not task:
        return jsonify({'error': 'Task not found'}), 404
    
    # Release staff when task is deleted
    if task.staff_id:
        staff = Staff.query.get(task.staff_id)
        if staff:
            staff.status = 'available'
    
    db.session.delete(task)
    db.session.commit()
    
    # Broadcast delete event
    socketio.emit('task_deleted', {'task_id': task_id}, room='control_room')
    
    return jsonify({'message': 'Task deleted'}), 200

# Analytics API
@app.route('/api/analytics/statistics', methods=['GET'])
@jwt_required()
def get_statistics():
    total_tasks = DispatchTask.query.count()
    pending_tasks = DispatchTask.query.filter_by(status='pending').count()
    in_progress = DispatchTask.query.filter_by(status='in_progress').count()
    completed = DispatchTask.query.filter_by(status='completed').count()
    
    total_staff = Staff.query.count()
    available_staff = Staff.query.filter_by(status='available').count()
    busy_staff = Staff.query.filter_by(status='busy').count()
    
    # Query detection stats for the last 24 hours
    time_24h_ago = datetime.utcnow() - timedelta(hours=24)
    
    total_detections = DetectionEvent.query\
        .filter(DetectionEvent.timestamp >= time_24h_ago)\
        .count()
    
    person_detections = DetectionEvent.query\
        .filter(DetectionEvent.timestamp >= time_24h_ago)\
        .filter_by(detection_type='person')\
        .count()
    
    vehicle_detections = DetectionEvent.query\
        .filter(DetectionEvent.timestamp >= time_24h_ago)\
        .filter(DetectionEvent.detection_type.in_(['car', 'bus', 'truck', 'motorcycle']))\
        .count()
    
    # Query average congestion level over the last 10 minutes
    from sqlalchemy import func
    avg_congestion = db.session.query(func.avg(CongestionData.congestion_level))\
        .filter(CongestionData.timestamp >= datetime.utcnow() - timedelta(minutes=10))\
        .scalar() or 0
    
    return jsonify({
        'tasks': {
            'total': total_tasks,
            'pending': pending_tasks,
            'in_progress': in_progress,
            'completed': completed
        },
        'staff': {
            'total': total_staff,
            'available': available_staff,
            'busy': busy_staff,
            'offline': total_staff - available_staff - busy_staff
        },
        'detections_24h': {
            'total': total_detections,
            'person': person_detections,
            'vehicle': vehicle_detections
        },
        'current_congestion': {'average_level': round(float(avg_congestion), 1)},
        'timestamp': datetime.utcnow().isoformat()
    }), 200

@app.route('/api/analytics/congestion', methods=['GET'])
@jwt_required()
def get_congestion():
    """
    Return recent congestion points for the heatmap layer.
    Each point: {lat, lng, intensity (0..1), person_count, congestion_level, timestamp}
    """
    minutes = request.args.get('minutes', 10, type=int)
    limit   = request.args.get('limit', 500, type=int)
    since   = datetime.utcnow() - timedelta(minutes=minutes)

    rows = (
        CongestionData.query
        .filter(CongestionData.timestamp >= since)
        .order_by(CongestionData.timestamp.desc())
        .limit(limit)
        .all()
    )

    points = []
    for r in rows:
        intensity = max(0.0, min(1.0, (r.congestion_level or 0) / 100.0))
        points.append({
            'lat': r.lat,
            'lng': r.lng,
            'intensity': round(intensity, 3),
            'person_count': r.person_count or 0,
            'vehicle_count': r.vehicle_count or 0,
            'congestion_level': r.congestion_level or 0,
            'area_name': r.area_name,
            'timestamp': r.timestamp.isoformat() if r.timestamp else None,
        })
    return jsonify(points), 200

@app.route('/api/analytics/detections', methods=['GET'])
@jwt_required()
def get_detections():
    """Return recent detection events (for frontend history queries)."""
    camera_id = request.args.get('camera_id', type=int)
    det_type   = request.args.get('type')
    minutes    = request.args.get('minutes', 60, type=int)
    limit      = request.args.get('limit', 100, type=int)

    since = datetime.utcnow() - timedelta(minutes=minutes)
    q = DetectionEvent.query.filter(DetectionEvent.timestamp >= since)
    if camera_id:
        q = q.filter(DetectionEvent.camera_id == camera_id)
    if det_type:
        q = q.filter(DetectionEvent.detection_type == det_type)
    events = q.order_by(DetectionEvent.timestamp.desc()).limit(limit).all()
    return jsonify([{
        'id': e.id,
        'camera_id': e.camera_id,
        'detection_type': e.detection_type,
        'count': e.count,
        'location': {'lat': e.location_lat, 'lng': e.location_lng} if e.location_lat else None,
        'timestamp': e.timestamp.isoformat() if e.timestamp else None,
    } for e in events]), 200


@app.route('/api/analytics/detections', methods=['POST'])
@jwt_required(optional=True)
def receive_detections():
    """Receive detection result from YOLO handler — JWT optional for internal calls."""
    data = request.get_json()
    
    if not data:
        return jsonify({'error': 'No data provided'}), 400
    
    # Debug: print all keys received
    print(f"[Debug] Received keys: {list(data.keys())}")
    
    camera_id = data.get('camera_id', 1)
    detections = data.get('detections', {})
    detection_objects = data.get('detection_objects', [])  # per-object detail list
    congestion = data.get('congestion')
    location = data.get('location')
    
    print(f"[Debug] detection_objects received: {len(detection_objects)} items")
    
    # Save detection event to database
    try:
        for detection_type, count in detections.items():
            if count > 0:
                event = DetectionEvent(
                    camera_id=camera_id,
                    detection_type=detection_type,
                    count=count,
                    location_lat=location.get('lat') if location else None,
                    location_lng=location.get('lng') if location else None,
                    timestamp=datetime.utcnow()
                )
                db.session.add(event)
        
        # Save congestion data
        if congestion and location:
            # Resolve area name: prefer cameras.json label, fall back to "Zone <id>"
            area_name = _resolve_camera_area_name(camera_id)
            congestion_record = CongestionData(
                lat=location.get('lat', 0),
                lng=location.get('lng', 0),
                area_name=area_name,
                person_count=congestion.get('person_count', 0),
                vehicle_count=congestion.get('vehicle_count', 0),
                congestion_level=congestion.get('congestion_level', 0),
                timestamp=datetime.utcnow()
            )
            db.session.add(congestion_record)
        
        db.session.commit()
        print(f"[DB] Saved {len(detections)} detection types and congestion data")
    except Exception as e:
        print(f"[DB Error] Failed to save: {e}")
        db.session.rollback()
    
    # Broadcast detection update to frontend
    total_detections = sum(detections.values()) if detections else 0
    emit_data = {
        'camera_id': camera_id,
        'detections': detections,
        'detection_objects': detection_objects,
        'total_detections': total_detections,
        'congestion': congestion,
        'location': location,
        'timestamp': data.get('timestamp')
    }
    print(f"[WebSocket] Broadcasting detection_update with {len(detection_objects)} objects, total={total_detections}")
    # Emit only to control_room so mobile staff do not receive raw detection frames
    socketio.emit('detection_update', emit_data, room='control_room', namespace='/')
    
    return jsonify({
        'message': 'Detection received',
        'camera_id': camera_id,
        'detections_count': sum(detections.values())
    }), 200

# ==================== CCTV Playback API ====================

@app.route('/api/playback/cameras', methods=['GET'])
@jwt_required()
def get_cameras():
    """Get list of all cameras (used by CCTV Playback — DEMO ONLY in this prototype)."""
    cameras = Camera.query.filter_by(is_active=True).all()
    resp = jsonify([c.to_dict() for c in cameras])
    resp.headers['X-Demo-Feature'] = 'cctv-playback'
    return resp, 200

@app.route('/api/playback/recordings', methods=['GET'])
@jwt_required()
def get_recordings():
    """Get recordings for a specific date and camera"""
    date_str = request.args.get('date')
    camera_id = request.args.get('camera_id', type=int)
    
    if not date_str or not camera_id:
        return jsonify({'error': 'Date and camera_id are required'}), 400
    
    try:
        # Parse date (YYYY-MM-DD)
        target_date = datetime.strptime(date_str, '%Y-%m-%d').date()
        start_datetime = datetime.combine(target_date, datetime.min.time())
        end_datetime = datetime.combine(target_date, datetime.max.time())
        
        # Query recordings for the date and camera
        recordings = VideoRecording.query.filter(
            VideoRecording.camera_id == camera_id,
            VideoRecording.start_time >= start_datetime,
            VideoRecording.start_time <= end_datetime
        ).order_by(VideoRecording.start_time).all()
        
        return jsonify([r.to_dict() for r in recordings]), 200
    except ValueError:
        return jsonify({'error': 'Invalid date format. Use YYYY-MM-DD'}), 400

@app.route('/api/playback/stream/<int:recording_id>', methods=['GET'])
@jwt_required()
def get_playback_stream(recording_id):
    """Demo-only placeholder for CCTV playback streaming.

    NOTE: In the current prototype CCTV Playback is marked as DEMO ONLY.
    The recordings table is seeded with metadata so the UI can render the
    timeline, but the actual video bytes are not served. A production
    deployment would stream the file via Flask's send_file or a dedicated
    media server (e.g. nginx-rtmp, MediaMTX).
    """
    recording = VideoRecording.query.get(recording_id)
    if not recording:
        return jsonify({'error': 'Recording not found'}), 404

    return jsonify({
        'demo': True,
        'message': 'CCTV Playback is demo-only in this prototype build. '
                   'Live monitoring is fully functional via the Live Monitor.',
        'recording_id': recording_id,
        'recording_meta': recording.to_dict(),
    }), 200

# WebSocket events
@socketio.on('connect')
def handle_connect():
    print('Client connected')
    emit('connection_response', {'status': 'connected'})

@socketio.on('join_control_room')
def handle_join_control():
    from flask_socketio import join_room
    join_room('control_room')
    emit('joined_room', {'room': 'control_room'})

# ==================== Seed Data ====================

def init_db():
    with app.app_context():
        db.create_all()
        
        if User.query.count() == 0:
            # Create admin user
            admin = User(username='admin', email='admin@example.com', role='admin')
            admin.set_password('admin123')
            db.session.add(admin)

            # Create operator user (used by docs / login UI defaults)
            operator = User(username='operator', email='operator@example.com', role='operator')
            operator.set_password('operator123')
            db.session.add(operator)
            
            # Create test staff members
            staff_data = [
                {'name': 'Alex Chan', 'employee_id': 'EMP001', 'phone': '+852 9123 4567',
                 'lat': 22.3193, 'lng': 114.1694},
                {'name': 'Ben Lee',  'employee_id': 'EMP002', 'phone': '+852 9123 4568',
                 'lat': 22.3293, 'lng': 114.1794},
                {'name': 'Chris Wong', 'employee_id': 'EMP003', 'phone': '+852 9123 4569',
                 'lat': 22.3093, 'lng': 114.1594}
            ]
            
            for s in staff_data:
                staff = Staff(
                    name=s['name'],
                    employee_id=s['employee_id'],
                    phone=s['phone'],
                    current_lat=s['lat'],
                    current_lng=s['lng'],
                    status='available'
                )
                db.session.add(staff)
            
            # Create test cameras
            if Camera.query.count() == 0:
                cameras_data = [
                    {'name': 'Camera 1 - Main Entrance', 'lat': 22.3193, 'lng': 114.1694},
                    {'name': 'Camera 2 - Parking Lot', 'lat': 22.3195, 'lng': 114.1696},
                    {'name': 'Camera 3 - Building A', 'lat': 22.3197, 'lng': 114.1698},
                ]
                for c in cameras_data:
                    camera = Camera(
                        name=c['name'],
                        location_lat=c['lat'],
                        location_lng=c['lng'],
                        is_active=True
                    )
                    db.session.add(camera)
            
            # Add test camera for video processing (if not exists)
            test_camera = Camera.query.filter_by(name='Test Video Camera').first()
            if not test_camera:
                test_camera = Camera(
                    name='Test Video Camera',
                    location_lat=22.3193,
                    location_lng=114.1694,
                    is_active=True
                )
                db.session.add(test_camera)
            
            # Create test video recordings (for today and yesterday)
            if VideoRecording.query.count() == 0:
                cameras = Camera.query.all()
                if cameras:
                    from datetime import timedelta
                    today = datetime.utcnow().date()
                    yesterday = today - timedelta(days=1)
                    
                    for camera in cameras:
                        # Today's recordings
                        for hour in [8, 12, 18]:
                            start = datetime.combine(today, datetime.min.time().replace(hour=hour))
                            end = start + timedelta(hours=1)
                            recording = VideoRecording(
                                camera_id=camera.id,
                                start_time=start,
                                end_time=end,
                                duration=3600
                            )
                            db.session.add(recording)
                        
                        # Yesterday's recordings
                        for hour in [9, 14, 19]:
                            start = datetime.combine(yesterday, datetime.min.time().replace(hour=hour))
                            end = start + timedelta(hours=1, minutes=30)
                            recording = VideoRecording(
                                camera_id=camera.id,
                                start_time=start,
                                end_time=end,
                                duration=5400
                            )
                            db.session.add(recording)
            
            db.session.commit()
            print("[init_db] Database initialised with test data")
            print("[init_db] Login accounts: admin / admin123  ·  operator / operator123")

# ==================== AI Analytics API ====================

def _generate_event_description(person_count, vehicle_count, congestion_level,
                                  area_name=None, trend=None):
    """Auto-generate natural language event description from detection data."""
    area = f"[{area_name}]" if area_name else "[Detection Zone]"

    if congestion_level >= 80:
        level_label = "Critical Congestion"
        suggestion  = "Dispatch multiple staff immediately"
    elif congestion_level >= 50:
        level_label = "Moderately High"
        suggestion  = "Dispatch staff for inspection"
    elif congestion_level >= 20:
        level_label = "Light Congestion"
        suggestion  = "Increase monitoring"
    else:
        level_label = "Normal"
        suggestion  = "Situation normal, monitoring continues"

    desc = f"{area}: {person_count} person{'s' if person_count != 1 else ''} detected"
    if vehicle_count > 0:
        desc += f", {vehicle_count} vehicle{'s' if vehicle_count != 1 else ''}"
    desc += f". Congestion {congestion_level}/100 ({level_label})"

    trend_text = {
        "increasing": " — crowd level rising ↑",
        "decreasing": " — crowd dispersing ↓",
        "stable":     " — crowd stable →",
    }.get(trend, "")
    desc += trend_text + f". {suggestion}."
    return desc


@app.route('/api/ai/events', methods=['GET'])
@jwt_required()
def get_ai_events():
    """Return AI-generated event descriptions (congestion + task events)."""
    limit = request.args.get('limit', 10, type=int)
    events = []

    # 1. Generate descriptions from recent congestion data
    recent_congestion = CongestionData.query \
        .order_by(CongestionData.timestamp.desc()) \
        .limit(limit // 2 + 1) \
        .all()

    for c in recent_congestion:
        congestion_level = c.congestion_level
        if congestion_level >= 80:
            severity = 'critical'
        elif congestion_level >= 50:
            severity = 'high'
        elif congestion_level >= 20:
            severity = 'medium'
        else:
            severity = 'low'

        events.append({
            'id': f'congestion_{c.id}',
            'type': 'detection',
            'timestamp': c.timestamp.isoformat(),
            'description': _generate_event_description(
                c.person_count, c.vehicle_count, congestion_level,
                area_name=c.area_name
            ),
            'severity': severity,
            'congestion_level': congestion_level,
            'person_count': c.person_count,
            'vehicle_count': c.vehicle_count,
        })

    # 2. Generate descriptions from recent tasks
    recent_tasks = DispatchTask.query \
        .order_by(DispatchTask.created_at.desc()) \
        .limit(limit) \
        .all()

    for t in recent_tasks:
        if len(events) >= limit:
            break
        staff_name = None
        if t.staff_id:
            s = Staff.query.get(t.staff_id)
            staff_name = s.name if s else f"Staff #{t.staff_id}"

        priority_label = {'low': 'Low', 'normal': 'Normal', 'high': 'High', 'urgent': 'Urgent'}.get(t.priority, t.priority.capitalize())
        severity_map = {'urgent': 'critical', 'high': 'high', 'normal': 'medium', 'low': 'low'}

        if staff_name:
            desc = f"[Dispatch Task] \"{t.title}\" assigned to {staff_name}. Priority: {priority_label}."
        else:
            desc = f"[Pending Dispatch] \"{t.title}\" created. Priority: {priority_label}, awaiting assignment."

        if t.description:
            snippet = t.description[:60] + ('...' if len(t.description) > 60 else '')
            desc += f" {snippet}"

        events.append({
            'id': f'task_{t.id}',
            'type': 'task',
            'timestamp': t.created_at.isoformat(),
            'description': desc,
            'severity': severity_map.get(t.priority, 'medium'),
            'task_id': t.id,
            'task_status': t.status,
        })

    # Sort by time descending
    events.sort(key=lambda x: x['timestamp'], reverse=True)
    events = events[:limit]

    return jsonify({
        'events': events,
        'count': len(events),
        'generated_at': datetime.utcnow().isoformat()
    }), 200


@app.route('/api/ai/predict', methods=['GET'])
@jwt_required()
def get_crowd_prediction():
    """Crowd flow trend prediction using pure-Python OLS linear regression."""
    import math

    minutes = request.args.get('minutes', 30, type=int)
    time_threshold = datetime.utcnow() - timedelta(minutes=minutes)

    records = CongestionData.query \
        .filter(CongestionData.timestamp >= time_threshold) \
        .order_by(CongestionData.timestamp.asc()) \
        .all()

    has_real_data = len(records) >= 3

    if has_real_data:
        y = [float(r.person_count) for r in records]
        n = len(y)
        x = list(range(n))

        # Ordinary least-squares (OLS) linear regression
        sum_x = sum(x)
        sum_y = sum(y)
        sum_xy = sum(xi * yi for xi, yi in zip(x, y))
        sum_xx = sum(xi * xi for xi in x)
        denom = n * sum_xx - sum_x ** 2

        if denom != 0:
            slope = (n * sum_xy - sum_x * sum_y) / denom
            intercept = (sum_y - slope * sum_x) / n
        else:
            slope = 0.0
            intercept = sum_y / n

        predicted_next = max(0, round(slope * n + intercept))
        avg_current = round(sum_y / n)

        # Coefficient of determination (R²)
        y_mean = sum_y / n
        ss_tot = sum((yi - y_mean) ** 2 for yi in y)
        ss_res = sum((yi - (slope * xi + intercept)) ** 2 for xi, yi in zip(x, y))
        r2 = round(1 - ss_res / ss_tot, 3) if ss_tot > 0 else 0.0

        trend = 'increasing' if slope > 0.5 else 'decreasing' if slope < -0.5 else 'stable'

        # Last 12 data points for chart display
        chart_slice = records[max(0, n - 12):]
        chart_data = [
            {
                'time': r.timestamp.strftime('%H:%M'),
                'count': r.person_count,
                'predicted': False
            }
            for r in chart_slice
        ]
        next_time = (records[-1].timestamp + timedelta(minutes=5)).strftime('%H:%M')
        chart_data.append({'time': next_time, 'count': predicted_next, 'predicted': True})

        return jsonify({
            'has_data': True,
            'is_demo': False,
            'current_count': avg_current,
            'predicted_next': predicted_next,
            'trend': trend,
            'slope': round(slope, 2),
            'r2': r2,
            'data_points': n,
            'chart_data': chart_data,
            'ai_description': _generate_event_description(
                avg_current, 0, min(100, avg_current), trend=trend
            ),
        }), 200

    else:
        # No real data — demo mode: generate realistic time-of-day curve
        now = datetime.utcnow()
        hour = now.hour
        minute = now.minute

        def simulated_crowd(h, m=0):
            # Morning rush 8-9, lunch rush 12-13, evening rush 17-19
            base = 15 + 25 * (
                math.exp(-((h - 8.5) ** 2) / 2) +
                0.8 * math.exp(-((h - 12.5) ** 2) / 2) +
                math.exp(-((h - 18) ** 2) / 3)
            )
            return max(2, round(base))

        chart_data = []
        for i in range(-11, 2):
            frac_h = hour + (minute / 60) + i * 5 / 60
            h = int(frac_h % 24)
            tick_label = f"{int(frac_h % 24):02d}:{int((frac_h % 1) * 60):02d}"
            chart_data.append({
                'time': tick_label,
                'count': simulated_crowd(frac_h),
                'predicted': i >= 0
            })

        current = simulated_crowd(hour + minute / 60)
        nxt = simulated_crowd(hour + minute / 60 + 5 / 60)
        trend = 'increasing' if nxt > current + 2 else 'decreasing' if nxt < current - 2 else 'stable'
        trend_label = {'increasing': 'Rising', 'decreasing': 'Falling', 'stable': 'Stable'}[trend]

        return jsonify({
            'has_data': False,
            'is_demo': True,
            'current_count': current,
            'predicted_next': nxt,
            'trend': trend,
            'slope': 0.0,
            'r2': 0.0,
            'data_points': 0,
            'chart_data': chart_data,
            'ai_description': f'Estimated {current} persons in current period, predicted {nxt} in next period. Trend: {trend_label}.',
        }), 200


# ==================== Live Video Feed ====================

@app.route('/api/video/push_frame', methods=['POST'])
def push_video_frame():
    """Receive a JPEG frame (base64) from video_stream_handler and store it. No auth needed — internal service only."""
    data = request.get_json(force=True) or {}
    frame_b64 = data.get('frame')
    camera_id = int(data.get('camera_id', 1))
    if not frame_b64:
        return jsonify({'error': 'missing frame'}), 400
    try:
        jpeg_bytes = base64.b64decode(frame_b64)
    except Exception:
        return jsonify({'error': 'invalid base64'}), 400
    with _frame_lock:
        _latest_frames[camera_id] = jpeg_bytes
        _frame_timestamps[camera_id] = datetime.utcnow()
    return jsonify({'ok': True})


def _mjpeg_generator(camera_id: int):
    """Yield MJPEG boundary frames indefinitely."""
    while True:
        with _frame_lock:
            frame = _latest_frames.get(camera_id)
        if frame:
            yield (
                b'--frame\r\n'
                b'Content-Type: image/jpeg\r\n\r\n' + frame + b'\r\n'
            )
            time.sleep(0.1)   # up to ~10 fps
        else:
            time.sleep(0.3)   # no feed yet; wait


@app.route('/api/video/stream/<int:camera_id>')
def video_stream(camera_id):
    """MJPEG stream for a given camera — no JWT so browser <img src> works."""
    resp = Response(
        _mjpeg_generator(camera_id),
        mimetype='multipart/x-mixed-replace; boundary=frame'
    )
    resp.headers['Access-Control-Allow-Origin'] = '*'
    resp.headers['Cache-Control'] = 'no-cache, no-store, must-revalidate'
    return resp


@app.route('/api/video/active_cameras')
def active_cameras():
    """Return list of camera IDs that have pushed at least one frame recently."""
    cutoff = datetime.utcnow()
    result = []
    with _frame_lock:
        for cam_id, ts in _frame_timestamps.items():
            age_seconds = (cutoff - ts).total_seconds()
            if age_seconds < 30:   # consider active if frame < 30s old
                result.append({'camera_id': cam_id, 'age_seconds': round(age_seconds, 1)})
    resp = jsonify({'cameras': result})
    resp.headers['Access-Control-Allow-Origin'] = '*'
    return resp


# ==================== Main ====================

if __name__ == '__main__':
    init_db()
    port = int(os.environ.get('PORT', 5001))
    host = os.environ.get('HOST', '0.0.0.0')
    debug_flag = os.environ.get('FLASK_DEBUG', '0') == '1'
    print(f"\n[Server] Starting on http://{host}:{port}  (debug={debug_flag})")
    print("[Server] Login: admin / admin123  ·  operator / operator123")
    print("[Server] Mobile: use 10.0.2.2:5001 from emulator, or your LAN IP from real device\n")
    socketio.run(app, host=host, port=port, debug=debug_flag, allow_unsafe_werkzeug=True)
