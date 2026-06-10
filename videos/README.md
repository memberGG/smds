# Video Sources

Place your camera video files here (`.MOV`, `.MP4`, etc.).

Video files are **not** committed to the repository because they are large and site-specific.

## Setup

1. Copy your footage into this folder.
2. Edit `backend/cameras.json` and set each camera `source`:
   - `"0"` — live webcam (default for Camera 1)
   - `"../videos/your_file.MOV"` — file-based source

Example:

```json
{
  "camera_id": 2,
  "source": "../videos/sample.mp4",
  "lat": 22.3180,
  "lng": 114.1680,
  "label": "Zone B"
}
```
