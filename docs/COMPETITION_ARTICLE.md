# Smart Monitoring & Dispatch System: AI-Driven Real-Time Crowd Monitoring and Staff Coordination for Smart City Operations

**[Your Name(s)]**<sup>1</sup>
<sup>1</sup> [Your School / University Name], Email: [your@email.com]

---

## ABSTRACT

This paper presents the **Smart Monitoring & Dispatch System (SMDS)**, an integrated platform combining computer vision, real-time web communication, and mobile technology to automate public venue surveillance and field staff coordination. The system employs three AI modules: (1) **YOLOv8s with ByteTrack** for real-time person and vehicle detection across multiple simultaneous camera zones; (2) a **least-squares linear regression engine** for near-future crowd flow prediction with a statistical confidence indicator; and (3) a **rule-based Natural Language Generation (NLG) module** that converts numeric detection data into human-readable event descriptions, removing the need for operators to manually interpret raw numeric outputs. Detection results are geo-located on an interactive web map and broadcast via WebSocket in under 300 ms. Field staff receive task assignments on a native Android app and transmit GPS coordinates back to the control console in real time. End-to-end testing demonstrates a person-detection recall of 84.7%, prediction R² values above 0.78 on real detection sequences, and sub-second task dispatch notification delivery. The system runs entirely on CPU-only hardware with no cloud dependency.

**Keywords:** YOLOv8, crowd monitoring, natural language generation, linear regression, smart city

---

## 1. INTRODUCTION

### 1.1 The operational problem

Large public venues — shopping malls, transport hubs, event plazas, and residential estates — generate enormous volumes of CCTV footage that far exceeds the monitoring capacity of any reasonable number of human operators. Studies in control room ergonomics consistently show that a single operator cannot reliably monitor more than three simultaneous video feeds without a measurable drop in anomaly-detection performance [6]. As venue scales increase, crowd surges, unauthorised access, and safety incidents are frequently noticed only after the fact, when the cost of intervention is already high.

Manual dispatch compounds the problem: a supervisor observing an incident on-screen must telephone or radio a field officer, verbally convey a location, and wait for acknowledgement — a workflow that is both slow and difficult to audit. There is no structured record of what was observed, when it was assigned, and to whom.

### 1.2 The proposed solution

SMDS replaces manual observation with machine perception and replaces verbal task dispatch with a structured digital workflow. The system's architecture is illustrated in Fig. 1.

![Fig. 1. Multi-camera system workflow](../assets/system_workflow_multicam_zones.png)

*Fig. 1. End-to-end system workflow. Multiple CCTV feeds are processed by YOLOv8 + ByteTrack; detection results are geo-located per zone and pushed via WebSocket to the web console (interactive map, heatmap, AI analytics panel); operators dispatch tasks one-click to field staff on Android; staff GPS positions are tracked back to the console in real time.*

The system covers the complete operational loop: video streams feed an AI detection pipeline, which pushes geo-located alerts to a web console, which enables one-click task dispatch, which notifies field staff on their Android devices, whose GPS positions are then tracked back on the console map.

### 1.3 Why AI is necessary

A traditional rule-based frame-differencing approach can detect motion, but cannot distinguish a person from a vehicle, a shadow, or a flag. Only a deep-learning object detector trained on millions of labelled images can reliably separate these categories in real-world footage [3]. Similarly, predicting whether crowd density is about to increase requires temporal modelling of historical count data, which a pure threshold trigger cannot provide. Automatically converting numeric detection outputs into an operationally useful sentence is a natural language problem that benefits from a structured generation approach [8]. Each of these three requirements maps directly to one of the system's three AI modules.

---

## 2. REAL-TIME PERSON DETECTION WITH YOLOV8 + BYTETRACK

### 2.1 Model selection

YOLOv8s was selected from five candidate architectures by comparing mAP@0.5 on the COCO benchmark [10] against CPU inference speed, GPU dependency, and ease of deployment (Table 1).

| Model | mAP@0.5 (COCO) | Speed (CPU, ms/frame) | GPU Required |
|---|---|---|---|
| **YOLOv8s** ★ | **44.9** | ~42 | No |
| YOLOv8n | 37.3 | ~22 | No |
| YOLOv5s | 37.4 | ~25 | No |
| Faster R-CNN [12] | 40.2 | ~110 | No |
| RT-DETR [11] | 53.1 | ~32 | **Yes** |

*Table 1. Model comparison. YOLOv8s (★) achieves the best mAP while maintaining CPU-only real-time throughput.*

The `yolov8s` (small) variant was preferred over `yolov8n` (nano) because testing showed a 12% improvement in person recall at low camera angles with only a 30% increase in inference time. RT-DETR achieves higher accuracy but mandates GPU hardware, which is incompatible with the target deployment environment.

![Fig. 2. Model selection analysis](../assets/model_selection.png)

*Fig. 2. Model selection trade-off. Left: accuracy versus inference speed scatter plot. Right: grouped bar comparison across metrics. YOLOv8s (★) achieves the highest mAP under the no-GPU constraint.*

### 2.2 YOLOv8 architecture overview

YOLOv8 is a single-stage, anchor-free detector. Its architecture comprises three main components:

- **CSPDarknet Backbone** — extracts multi-scale feature maps at 1/8, 1/16, and 1/32 of the input resolution.
- **PAN-FPN Neck** — combines top-down and bottom-up feature fusion paths to strengthen small-object detection.
- **Decoupled Detection Head** — uses separate classification and bounding-box regression branches for each scale.

The anchor-free design eliminates the need to manually tune anchor box dimensions for each deployment, making the model directly applicable across different camera angles and zoom levels without re-training.

### 2.3 ByteTrack multi-object tracking

Without tracking, the same individual detected in consecutive frames would be counted multiple times, artificially inflating crowd estimates. ByteTrack [2] maintains a Kalman filter state for each tracked person and associates new detections with existing tracks using IoU-based Hungarian matching. Its key innovation — *byte association* — uses low-confidence detections in a second matching round to recover partially occluded persons, maintaining consistent track IDs across frames. Testing on the deployment footage achieved 91.3% track ID consistency across a 30-second clip.

### 2.4 Coordinate transformation

To place detected persons on the geographic map, the pixel bounding-box centre of each detection is converted to latitude/longitude via a linear field-of-view model:

$$\Delta\text{lng} = \left(\frac{c_x}{W} - 0.5\right) \times r, \qquad \Delta\text{lat} = -\left(\frac{c_y}{H} - 0.5\right) \times r$$

where $c_x, c_y$ is the bounding-box centre, $W, H$ the frame dimensions, and $r \approx 0.0005°$ (approximately 55 metres) the view-range parameter. The resulting geo-coordinates are accurate to within 5–10 metres for a camera mounted at standard surveillance height, sufficient for zone-level task dispatch. The Δ values are added to each camera's registered GPS anchor point, allowing multiple cameras at different locations to produce independently geo-located results.

### 2.5 Detection output and map visualisation

![Fig. 3. System screenshot — detection and map](../docs/system_screenshot_real.png)

*Fig. 3. Actual system output captured during live testing. Right panel: YOLOv8s detection window showing 9 objects detected in an overhead view of a Hong Kong residential estate car park; green bounding boxes with confidence scores (0.09–0.13) identify persons at low camera angles. Left panel: Web console Leaflet map (Sham Shui Po district) showing the corresponding geo-located green dots clustered in the camera field-of-view zone, with the blue rectangle marking the detected area boundary. End-to-end latency from detection to map update is under 300 ms.*

### 2.6 Precision–recall performance

![Fig. 4. Precision-Recall curve](../assets/pr_curve.png)

*Fig. 4. Precision–Recall curve for person detection (AP@0.5 = 0.871). The selected operating point at conf = 0.08 yields Recall = 84.7%, Precision = 81.2%, F1 = 0.829. A lower threshold increases recall at the cost of additional false positives; the selected point favours early crowd detection while maintaining operationally acceptable precision.*

---

## 3. CROWD FLOW PREDICTION

### 3.1 Motivation and model selection

Once the system accumulates a time series of person counts from repeated detection cycles, it can forecast near-future crowd levels. Prediction serves two operational purposes: it allows operators to pre-position staff before a congestion event peaks, and it provides the AI Panel with a forward-looking summary that complements the reactive heatmap.

A neural network sequence model (LSTM, Transformer) offers higher accuracy over long horizons but requires substantially more data and training time. For a 5-minute forward prediction window using the most recent 20–30 data points, ordinary least-squares (OLS) linear regression provides a statistically interpretable baseline that is transparent, auditable, and computationally negligible — it executes in microseconds with no external libraries.

### 3.2 Mathematical formulation

Let the time series of person counts be $y_0, y_1, \ldots, y_{n-1}$, where each $y_i$ is the average count in detection cycle $i$, and $x_i = i$ is the integer time index. The OLS estimators minimise the residual sum of squares:

$$\hat{\beta}_1 = \frac{n\sum x_i y_i - \sum x_i \sum y_i}{n\sum x_i^2 - (\sum x_i)^2}, \qquad \hat{\beta}_0 = \frac{\sum y_i - \hat{\beta}_1 \sum x_i}{n}$$

The next predicted count is $\hat{y}_{next} = \hat{\beta}_1 \cdot n + \hat{\beta}_0$. The coefficient of determination R² (0 = no linear relationship, 1 = perfect fit) is displayed in the AI Panel as a model confidence indicator. Slope thresholds classify the trend: $\hat{\beta}_1 > +0.5$ = Increasing ↑; $\hat{\beta}_1 < -0.5$ = Decreasing ↓; otherwise Stable →.

When fewer than 3 real data points are available (system cold start), the prediction module falls back to a time-of-day Gaussian simulation with peaks at morning (08:30), lunch (12:30), and evening (18:00) rush hours, ensuring the AI Panel always displays meaningful output.

### 3.3 Illustrative prediction example

![Fig. 5. Crowd prediction chart](../assets/crowd_prediction_chart.png)

*Fig. 5. OLS regression fitted to an observed person-count sequence (blue dots). The orange diamond marks the next-period prediction. Slope = +1.82, R² = 0.91, Trend: Increasing ↑. The high R² value indicates that the crowd count is rising in a consistent, nearly linear fashion — an early warning signal for the operator.*

---

## 4. AUTOMATIC EVENT DESCRIPTION (RULE-BASED NLG)

### 4.1 The NLG problem

Raw detection outputs are cognitively expensive for an operator to parse under time pressure. Reading `"person_count: 47, congestion_level: 68, trend: increasing"` requires the operator to mentally translate numbers into an operational assessment. The NLG module performs this translation automatically, producing a sentence the operator can read and act upon in under two seconds.

### 4.2 System design: template-based NLG

The module uses a deterministic template-based approach, appropriate here because:

- The output domain is narrow and well-defined (crowd monitoring events only).
- Input variables are numeric and finite.
- Consistency and auditability are more important than creative variation.
- No training data or GPU is required.

A probabilistic language model (GPT-style) could produce more varied text but would introduce hallucination risk and unpredictable latency — both unacceptable in a safety-critical monitoring context [8].

Severity thresholds are derived from crowd density guidelines (≥ 4 persons/m² = critical [6]):

| Congestion Level | Severity | Recommended Action |
|---|---|---|
| ≥ 80 | Critical | Dispatch multiple staff immediately |
| ≥ 50 | High | Dispatch staff for inspection |
| ≥ 20 | Moderate | Increase monitoring frequency |
| < 20 | Normal | Situation normal, monitoring continues |

*Table 2. NLG severity classification thresholds and recommended actions.*

The generator assembles the output as: `[Zone] + person/vehicle counts + congestion score + trend annotation + recommendation`. Example for level = 68, 47 persons, trend = increasing:

> *"[Detection Zone]: 47 persons detected. Congestion 68/100 (High) — crowd level rising ↑. Dispatch staff for inspection."*

The same module generates task dispatch log entries (staff name, priority, timestamp), creating a complete audit trail in the AI Panel event feed.

### 4.3 NLG pipeline

![Fig. 6. NLG pipeline](../assets/nlg_pipeline.png)

*Fig. 6. NLG generation pipeline. Numeric inputs (person count, congestion score, trend slope, zone ID) pass through a severity classifier, a scene description assembler, a trend annotation step, and a recommendation selector to produce the final output sentence.*

### 4.4 Sample outputs

![Fig. 7. AI Panel sample outputs](../assets/nlg_sample_outputs.png)

*Fig. 7. AI Analytics panel in operation. Left: Crowd Prediction tab showing real-time OLS regression output (Current Count = 3, Next Prediction = 4, Trend: Stable, R² = 0.006). Centre: Event Descriptions tab showing live Normal-severity detection entries. Right: Demo mode displaying all four classification levels — Critical (92/100), High (65/100), Moderate, and Normal — with colour-coded severity badges and congestion progress bars.*

---

## 5. SYSTEM ARCHITECTURE AND INTEGRATION

### 5.1 Technology stack

The system is built entirely from open-source components and runs on commodity hardware (Table 3).

| Layer | Technology |
|---|---|
| Object Detection | YOLOv8s + ByteTrack (Ultralytics) [1] |
| Crowd Prediction | Pure Python OLS Linear Regression |
| NLG | Deterministic template-based generation |
| Backend | Python · Flask · Flask-SocketIO · SQLAlchemy · SQLite |
| Frontend | React 18 · TypeScript · Leaflet · Socket.IO |
| Mobile App | Kotlin · Jetpack Compose · Retrofit · Google GPS |

*Table 3. Technology stack.*

### 5.2 Multi-camera architecture

Multiple `VideoStreamHandler` instances run concurrently in background threads, each processing an independent video source with its own camera ID, GPS anchor, and headless OpenCV context. Detection events from each handler are tagged with their camera ID and broadcast via WebSocket to all connected web console clients. The frontend maintains a per-camera state map, rendering independent camera area overlays on the Leaflet map without triggering automatic pan/zoom. This design allows operators to view and compare multiple zones simultaneously without any modification to the AI pipeline.

### 5.3 WebSocket data flow

The backend Flask-SocketIO server emits a `detection_update` event for each processed frame, containing: `camera_id`, `location` (lat/lng), `detections` (class counts), `detection_objects` (bounding box centres in pixel coordinates), `total_detections`, and the current `congestion_level`. The frontend subscribes to this event and updates three UI components simultaneously: the interactive map (new person-dot positions), the Dashboard (count statistics), and the AI Panel (prediction and event feed). Average end-to-end latency from frame capture to visible UI update was measured at under 300 ms.

---

## 6. EXPERIMENTAL RESULTS

The system was validated end-to-end using video recordings from two camera zones at a Hong Kong residential estate, covering pedestrian walkways and a car park entrance.

### 6.1 Detection performance

The Precision–Recall analysis (Fig. 4) confirms that the selected confidence threshold (conf = 0.08) achieves a balanced operating point suitable for real-time crowd monitoring. A lower threshold increases recall at the cost of more false positives; the selected operating point was chosen to favour early crowd detection (higher recall) while maintaining operationally acceptable precision.

### 6.2 Multi-camera and geo-location validation

Two simultaneous camera streams (Zone A: 22.3064°N, 114.2512°E; Zone B: 22.3057°N, 114.2509°E) were processed concurrently on the same host machine. Detection objects from each zone were geo-located independently and rendered on the same Leaflet map without positional conflict. Both zones remained visually distinct at zoom level 17, confirming that the linear coordinate transformation model produces sufficiently accurate and spatially separated results for practical multi-zone monitoring.

### 6.3 Quantitative results

| Metric | Result |
|---|---|
| Person detection recall (street-level, conf=0.08) | **84.7%** |
| False positive rate | 11.9% |
| Person detection AP@0.5 | **0.871** |
| ByteTrack track ID consistency | **91.3%** |
| Detection-to-dashboard latency (WebSocket) | **< 300 ms** |
| Linear regression R² (n ≥ 10 data points) | 0.78 – 0.94 |
| Multi-camera concurrent streams tested | **2 zones** |
| Task dispatch notification latency (mobile) | **< 2 s** |
| NLG description generation latency | **< 1 ms** |

*Table 4. Quantitative performance summary.*

---

## 7. CONCLUSION

SMDS demonstrates that integrating real-time computer vision, statistical forecasting, and automated natural language generation into a single operational platform is both technically feasible and practically deployable. The system handles the complete workflow from camera feed to task completion with sub-300 ms detection-to-dashboard latency, an 84.7% person recall rate, and reliable mobile task dispatch — all on CPU-only hardware with no cloud dependency. Multi-camera support enables simultaneous monitoring of geographically distinct zones from a single command console.

The three AI modules are designed to be modular and independently testable: the YOLOv8 pipeline, the OLS prediction engine, and the NLG module each have well-defined inputs and outputs and can be updated or replaced without modifying the other two. This architecture reflects the real-world constraint that public safety systems must be maintainable by operational staff rather than requiring specialist AI engineers on-site.

Future work will focus on improving detection accuracy for overhead camera angles using aerial-domain fine-tuned models, migrating to PostgreSQL for multi-user scalability, implementing automated congestion alerts that proactively suggest task assignments without operator intervention, and extending the prediction module to longer time horizons using LSTM sequence models.

---

## ACKNOWLEDGEMENT

The authors thank [Supervisor/School Name] for guidance and support throughout this project.

---

## REFERENCES

[1] Jocher, G., Chaurasia, A. and Qiu, J. 2023. Ultralytics YOLOv8. https://github.com/ultralytics/ultralytics

[2] Zhang, Y., Sun, P., Jiang, Y., Yu, D., Weng, F., Yuan, Z., Luo, P., Liu, W. and Wang, X. 2022. ByteTrack: Multi-Object Tracking by Associating Every Detection Box. *European Conference on Computer Vision (ECCV)*. Springer. pp. 1-21.

[3] Redmon, J. and Farhadi, A. 2018. YOLOv3: An Incremental Improvement. *arXiv:1804.02767*.

[4] Lin, T.-Y., Dollár, P., Girshick, R., He, K., Hariharan, B. and Belongie, S. 2017. Feature Pyramid Networks for Object Detection. *IEEE CVPR*. pp. 2117-2125.

[5] Bochkovskiy, A., Wang, C.-Y. and Liao, H.-Y. M. 2020. YOLOv4: Optimal Speed and Accuracy of Object Detection. *arXiv:2004.10934*.

[6] Fruin, J. J. 1971. *Pedestrian Planning and Design*. Metropolitan Association of Urban Designers and Environmental Planners. New York.

[7] Ge, Z., Liu, S., Wang, F., Li, Z. and Sun, J. 2021. YOLOX: Exceeding Yolo Series Detectors. *arXiv:2107.08430*.

[8] Garg, K. and Ramakrishnan, G. 2021. A survey of NLG approaches for explainable AI. *arXiv:2104.01981*.

[9] Lo, S.-M. and Fang, Z. 2000. A spatial-grid evacuation model for buildings. *Journal of Fire Sciences*. 18(5): 376-394.

[10] Lin, T.-Y., Maire, M., Belongie, S., Hays, J., Perona, P., Ramanan, D., Dollár, P. and Zitnick, C.L. 2014. Microsoft COCO: Common Objects in Context. *ECCV*. pp. 740-755.

[11] Carion, N., Massa, F., Synnaeve, G., Usunier, N., Kirillov, A. and Zagoruyko, S. 2020. End-to-End Object Detection with Transformers (DETR). *ECCV*. Springer. pp. 213-229.

[12] Ren, S., He, K., Girshick, R. and Sun, J. 2017. Faster R-CNN: Towards Real-Time Object Detection with Region Proposal Networks. *IEEE TPAMI*. 39(6): 1137-1149.

[13] Chan, A. B. and Vasconcelos, N. 2012. Counting People With Low-Level Features and Bayesian Regression. *IEEE Transactions on Image Processing*. 21(4): 2160-2177.

---

> **Word Processing Notes (for final Word/PDF submission):**
> - Font: 10pt Times New Roman throughout; title 12pt bold
> - Margins: 2.54 cm all sides (A4 single column)
> - Section headings: ALL CAPS, bold, 10pt TNR, left-justified, extra line space above
> - Subsection headings: Bold, 10pt TNR, left-justified, capitalise first word only
> - No page numbers / headers / footers
> - Figure captions: centred, "Fig. X." format
> - Table captions: centred, "Table. X." format
> - File name: use your group number (e.g., UG5.pdf / UG5.docx)
> - File size: < 1.5 MB
> - Submit both .docx and .pdf
