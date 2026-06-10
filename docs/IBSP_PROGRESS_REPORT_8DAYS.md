# IBSP Progress Report – 8-Day Log

**Project:** Implementation of Smart Monitoring & Dispatch System Using Computer Vision and Real-time Web Technologies  
**Reporting Period:** [Fill in dates]

---

## Day 1

### Project Brief for your IBSP

This IBSP centres on building a Smart Monitoring and Dispatch System that brings together computer vision, real-time web communication, and mobile technology into a single integrated platform. The problem it addresses is one that many control rooms face: operators are required to watch dozens of camera feeds simultaneously, anomalies such as crowd surges or unauthorised access are often noticed only after the fact, and coordinating field staff typically relies on phone calls and experience rather than live data. Our system is designed to close that gap. It uses YOLOv8 to detect people and vehicles in real-time video streams from CCTV cameras or drone footage, displays the results on an interactive Leaflet map in a web-based control console, and enables operators to dispatch staff directly from the map with a single click. Field staff receive task notifications and GPS tracking is handled by a native Android application built in Kotlin and Jetpack Compose. The backend is a Flask application providing a RESTful API, JWT authentication, WebSocket broadcasts via Flask-SocketIO, and a SQLite database managed through SQLAlchemy. The project draws directly on three taught modules: Object-oriented and Mobile Device Programming, Artificial Intelligence and Big Data, and Computer Vision and Image Processing. The intended users are control room operators and field staff in public safety, event management, or facility management contexts.

### Activities (Day 1)

The first working day was devoted to planning, environment setup, and creating the project skeleton. I began with a meeting with my supervisor to review the project brief, clarify the intended scope, and agree on the order in which components would be built. We decided to prioritise the backend API and database first, then the frontend, and finally YOLO integration, because the API forms the foundation that everything else depends on. After the meeting, I set up the development environment: Python 3.11 was selected over 3.12 or 3.13 because OpenCV and several YOLO dependencies have known compatibility problems with newer versions. I created and activated a virtual environment, then installed Flask, Flask-SocketIO, Flask-SQLAlchemy, Flask-JWT-Extended, and bcrypt. Node.js and npm were configured for the React frontend. I initialised a Git repository and created the folder structure—backend, frontend, mobile, docs—so that the project is organised from the start. I defined the initial SQLAlchemy models for User, Staff, DispatchTask, DetectionEvent, and CongestionData, and configured a minimal Flask server that starts cleanly and responds to a health-check route. I also read through the Ultralytics YOLO documentation to understand the inference API and plan the video processing module. By the end of the day, the backend server was running and returning a JSON response on the root route, confirming that the foundation was in place.

---

## Day 2

### Activities (Continued)

Day 2 was focused on building out the full backend API layer and connecting it to a working React frontend. I implemented Flask REST endpoints for all core resources: authentication (POST /api/auth/login, POST /api/auth/staff-token), staff management (GET, POST, PUT, DELETE /api/staff), task dispatch (GET, POST, PUT, DELETE /api/events/tasks), and analytics (GET /api/analytics/statistics, GET /api/analytics/congestion). Each route is protected by JWT; the JWT-Extended library validates the Bearer token in the Authorization header, and role-based access control distinguishes admin from operator. I used Postman to test every endpoint systematically: login returned a token, the token unlocked protected routes, and CRUD operations on staff and tasks behaved correctly. I then initialised the React project with Create React App and TypeScript and configured Axios with an interceptor that reads the token from localStorage and attaches it to every request. CORS was added to Flask so that the React development server on port 3000 can call the Flask server on port 5001 without being blocked. I created seed data for three test staff members and two sample tasks so that the frontend immediately has something to display. I also integrated Flask-SocketIO, verified that the server accepted WebSocket connections from the browser, and defined the join_control_room event so that the frontend could subscribe to live updates. By the end of the day, the two sides were communicating reliably over both REST and WebSocket, and the foundation for all subsequent work was complete.

---

## Day 3

### Activities (Continued)

Day 3 was dedicated to the React frontend and its most important component: the interactive Leaflet map. I installed react-leaflet and leaflet, set the initial centre to Hong Kong (22.3193, 114.1694), and built the MapView component with support for multiple layers. Staff markers are displayed as blue circular icons with the staff member's initials; the icon colour changes to orange when a staff member is busy and grey when offline. Task markers use pin icons whose colour reflects priority—green for low, blue for normal, orange for high, and red for urgent. Clicking a task marker opens a popup showing the task title, status, and assigned staff. I implemented the task creation workflow: clicking anywhere on the map opens a DispatchModal that pre-fills the latitude and longitude from the click event; the operator enters a title, description, and priority, selects a staff member from a dropdown, and submits. The form posts to the create-task API and the new marker appears on the map immediately. I also built the heatmap layer using Leaflet.heat, which takes an array of coordinate–intensity pairs from the backend and renders a colour gradient overlay showing where detections are densest. The WebSocket client listens for detection_update events and refreshes the heatmap in real time without requiring a page reload.

### Survey Data / Test Results (Initial)

I ran a structured set of tests to verify the foundations before moving to more complex features. All REST endpoints returned the expected status codes: GET /api/staff returned 200 with the seeded list, POST /api/events/tasks returned 201 with the new task object, and DELETE operations returned 200 with a confirmation message. The WebSocket client joined the control room successfully, confirming that the Flask-SocketIO setup was correct. JWT authentication was tested with both valid and expired tokens; an expired token correctly returns 401, and the frontend intercepts this and redirects to the login page. I verified that staff markers and task markers render at the correct coordinates by using known Hong Kong locations. The heatmap layer was tested with synthetic data containing three points of different intensities; all three rendered at the correct positions with the expected colour gradient. I recorded all results in a test log file (docs/TEST_LOG.md) to provide a baseline for regression testing later. The map interaction for task creation was confirmed: clicking the map, filling in the form, and submitting created a task that appeared immediately on the map with a pin at the clicked location.

---

## Day 4

### Survey Data / Test Results / Prototype (Continued)

Day 4 was the most technically intensive day so far. I completed the video processing module by writing a standalone Python script, video_stream_handler.py, which accepts a video source (file path, webcam index, RTSP URL, or YouTube live stream), a camera ID, and a geographic location as command-line arguments. The script reads frames using OpenCV, passes each frame to the YOLOv8 detector, converts the pixel-space bounding box centres to latitude and longitude using a simple linear transformation based on the camera's field of view and zoom level, and posts the results to the backend API. I ran the script on three test videos—a street-level pedestrian view, a car park recording, and a simulated drone clip—and verified that detections were posted and then broadcast via WebSocket to the frontend. The heatmap on the React console updated in real time, and staff markers showed the correct positions. I tested the full pipeline end-to-end with a sample video at 30 fps, processing every third frame (to reduce CPU load) and posting approximately 10 detection batches per second. The prototype demonstrated that the whole system could work: video in, detections out, map updated, task dispatched, mobile notified. I also tested the mobile app stub: the Android app received a task_dispatch WebSocket event and displayed the task title.

### Findings

Several important findings emerged from the Day 4 testing. YOLOv8 nano (yolov8n.pt) performs reliably for person and vehicle detection in street-level camera angles with confidence thresholds around 0.4 to 0.5, achieving detection rates that are adequate for real-time monitoring. Overhead or near-vertical camera angles present a more significant challenge: persons appear as small blobs from above, and the model's accuracy drops considerably because it was trained primarily on standard photographic perspectives. To address this, I tested with a lower confidence threshold of 0.25 and a larger input image size of 1280 pixels, which improved recall at the cost of more false positives. I also discovered that the imgsz parameter must be a multiple of 32; providing 1080 triggers an automatic upward adjustment to 1088, which YOLO logs as a warning. The coordinate transformation from pixel to geographic coordinates works well for cameras with a known field of view, but calibration is needed for each deployment. WebSocket broadcasting from the backend to the frontend added less than 50 milliseconds of latency in local testing, which is well within the threshold for a monitoring application. The ByteTrack tracker (bytetrack.yaml) successfully maintained consistent IDs for individual persons across frames, which is important for accurate crowd counting and for avoiding double-counting.

---

## Day 5

### Difficulties Encountered

Several significant technical problems emerged on Day 5. The first and most disruptive was an OpenCV–NumPy compatibility error. The installed version of OpenCV had been compiled against NumPy 1.x, but the environment had NumPy 2.2 installed, causing a runtime crash with the message "A module that was compiled using NumPy 1.x cannot be run in NumPy 2.2." Downgrading NumPy to version 1.26.4 in requirements.txt and reinstalling resolved this. The second problem involved PyTorch 2.6, which changed the default behaviour of torch.load to set weights_only=True. When YOLOv8 tried to load its checkpoint file, it raised a WeightsUnpickler error because the Ultralytics checkpoint format includes non-tensor data. I applied a temporary workaround by patching torch.load in the YOLODetector class to set weights_only=False, matching what previous PyTorch versions did by default. The third issue was authentication: the video stream handler was calling POST /api/analytics/detections, but the endpoint required a valid JWT because it was decorated with @jwt_required(). I resolved this by adding @jwt_required(optional=True) to allow both authenticated and unauthenticated calls from trusted internal services, and by providing a get_token.py utility script so the user can generate and store a token in a .api_token file. The fourth problem was that detection markers appeared at incorrect positions on the map. After investigation, I found that the camera location parameters passed to the coordinate transformation formula were test values that did not match the actual recording location, causing markers to appear in the wrong area.

### Plan to Overcome

Each identified problem has a concrete mitigation plan. NumPy will be pinned to version 1.26.4 in requirements.txt with a comment explaining the reason, and a compatibility check will be added to the startup script. For PyTorch 2.6 and the weights_only issue, the temporary patch will remain in place until Ultralytics releases an official fix compatible with PyTorch 2.6; we will monitor the Ultralytics GitHub repository for this. The video stream handler will read its API token from the environment variable API_TOKEN or from the .api_token file created by get_token.py, and will refuse to start if neither is present, preventing silent 401 failures. To fix coordinate transformation, a calibration step will be documented in the README: the user must specify the camera's physical latitude, longitude, and estimated viewing range in metres, then verify that a known reference point (such as a building corner) maps to the correct screen position. A --debug flag will be added to video_stream_handler.py to print the computed coordinates for each detection, making calibration faster. We will also implement stricter input validation on the backend to reject badly formed detection payloads early and return a descriptive error.

---

## Day 6

### Difficulties (Continued)

Additional difficulties surfaced when testing the integrated system end-to-end. The mobile app displayed an empty task list despite tasks existing in the database. The root cause was that the task list API filtered by staff_id when the query parameter was present, but tasks created without an assigned staff_id were excluded. I corrected this by ensuring that the dispatch modal always requires a staff member to be selected, and by updating the mobile API call to pass the logged-in staff's ID so only relevant tasks are returned. I added a validation message in the modal so that submitting without selecting staff shows a clear error rather than silently failing. The Current Congestion widget in the React dashboard displayed 0% permanently even when the video handler was sending detection data. The problem was in the WebSocket handler on the frontend: it was reading a congestion field that did not exist at the top level of the detection_update payload; instead, the congestion data was nested one level deeper. I updated the handler to read the correct path and refreshed the progress bar accordingly. For overhead camera views, person detection accuracy remained low even after reducing the confidence threshold. I researched alternatives and documented in DETECTION_TIPS.md that switching to a model fine-tuned on aerial imagery (such as a custom YOLOv8 model trained on drone footage) would likely improve results significantly, though retraining is outside the current scope.

### Improvements After Consulting the Supervisor

A supervision session on Day 6 resulted in several concrete improvements to the user interface and workflow. My supervisor reviewed the system and noted that the detection markers were cluttering the map when many persons were detected simultaneously, making it hard to read. I changed the display to use small coloured dots rather than larger icons, and reduced the opacity of older detections so that the most recent ones stand out. The camera monitoring area visualisation was updated to show only the camera's field-of-view zone as a semi-transparent polygon rather than covering the entire map with a coloured overlay. My supervisor also requested that detection counts (person count, vehicle count) be shown as a numeric badge on the camera marker rather than as text labels on each individual detection point, which is cleaner and easier to read at a glance. The Account Management page was redesigned to merge the user list and the create-account form onto a single page, eliminating the need to navigate between two views. The legend was removed from the map as my supervisor felt it took up space without adding meaningful information. Finally, all remaining Chinese text in the interface was replaced with English to match the project brief's requirement for an English-language system, and emoji usage in the UI was removed for a more professional appearance.

---

## Day 7

### Improvements (Continued)

Day 7 was largely a consolidation and fixing day, addressing a backlog of smaller bugs and making the overall system more stable. I updated the heatmap rendering logic so that the intensity values passed to Leaflet.heat are properly derived from the congestion_level field in the detection payload, ranging from 0.0 to 1.0. Previously, all heat points were given the same intensity regardless of detection density, which made the heatmap misleading. I fixed a Python DeprecationWarning caused by datetime.utcnow() calls throughout the backend by replacing them with datetime.now(timezone.utc), which is the recommended approach in Python 3.12 and later. An IndentationError in video_stream_handler.py on the fps calculation line was causing the script to fail immediately on startup; I corrected the indentation and added a try-except block around the FPS reading to handle video files that do not report their frame rate correctly. On the Android side, I fixed several compilation errors in MainActivity.kt: I replaced raw SharedPreferences access with the KTX edit lambda, added the explicit NavBackStackEntry type annotation required by newer versions of the Navigation Compose library, and replaced manual permission checks with ContextCompat.checkSelfPermission for correctness across API levels. The mobile TaskListScreen was updated to auto-refresh every 30 seconds using a LaunchedEffect loop, so that staff receive new task assignments promptly without having to manually pull to refresh.

### Any Changes in the Project Brief

A number of changes to the original project brief were formalised on Day 7 based on practical experience and supervisor feedback. The most significant change is the mobile platform: the original brief specified React Native with Expo, but this was changed to native Android using Kotlin and Jetpack Compose. The reasons were threefold: the Kotlin/Compose stack integrates more cleanly with Android's GPS and permission APIs, the build process is more straightforward for a device-specific deployment, and the resulting APK can be installed directly on a test device without an Expo Go dependency. The video monitoring architecture was also refined. The original plan included an embedded video player in the web console, but this was removed because streaming MJPEG video through the Flask server added significant complexity and bandwidth overhead. Instead, the video handler runs as a separate process, sends only the detection data (not the raw video frames) to the backend, and the web console displays the resulting markers and heatmap. The CCTV Playback page was retained as a separate feature for historical review of recordings stored on disk. Account Management was expanded to support creating operator accounts without requiring an email address, making the system easier to configure in a lab or demonstration environment. Task editing and deletion were added after it became clear that operators frequently need to correct or cancel a dispatched task.

---

## Day 8

### Personal Reflection

Completing this IBSP over eight days has been one of the most practically educational experiences of my studies. I came into the project with reasonable knowledge of the individual components—Flask, React, YOLO, Android development—but combining them into a single coherent system exposed gaps and required me to develop new skills. Debugging the NumPy and PyTorch compatibility issues taught me to read error messages carefully and to check the version matrix before installing dependencies. Working through the coordinate transformation problem showed me how important it is to understand the mathematical assumptions behind a piece of code, not just its API. The supervision session on Day 6 was valuable in a different way: seeing the system through my supervisor's eyes revealed UI problems that I had become blind to because I was too close to the code. I learned to separate what works technically from what works for a user. The decision to switch the mobile app from React Native to Kotlin was a pragmatic one, and making that call mid-project reinforced the importance of being willing to revise initial decisions when evidence warrants it. Looking back, I would have benefited from setting up automated integration tests earlier, because manually retesting the full pipeline after each change was time-consuming. In the next phase, I intend to focus on improving detection accuracy for overhead camera angles, adding confidence score filtering to reduce false positives, and exploring whether a lightweight model trained on aerial data could be integrated without significantly increasing inference time. I also plan to improve the mobile app's offline resilience so that staff can continue to view previously loaded tasks if the network connection drops temporarily.

---

## Summary Table

| Day | Focus Areas | Word Count (approx.) |
|-----|-------------|----------------------|
| 1 | Project Brief, Environment Setup, DB & Backend Init | ~420 |
| 2 | REST API, JWT Auth, React Frontend, WebSocket Init | ~360 |
| 3 | Map, Task Dispatch, Heatmap, WebSocket; Initial Tests | ~420 |
| 4 | YOLO Integration, Full Pipeline Prototype, Findings | ~420 |
| 5 | Difficulties: NumPy, PyTorch, 401, Coordinates; Plan | ~460 |
| 6 | Difficulties: Mobile, Congestion; Supervisor Improvements | ~440 |
| 7 | Code Fixes, Heatmap, Mobile; Project Brief Changes | ~430 |
| 8 | Personal Reflection | ~380 |

---

**- END -**
