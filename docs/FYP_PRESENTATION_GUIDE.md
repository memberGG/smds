FYP Final Presentation — Delivery Guide & Design Rationale

File: docs/FYP_PRESENTATION.html (open in Chrome / Safari / Edge)

How to run the slideshow
1. Double-click the HTML file. It opens in your default browser.
2. Use right arrow / space to advance, left arrow to go back, Esc for slide overview.
3. Press S to open a separate Speaker Notes window (handy if you have a second screen).
4. Press F11 to enter full-screen mode in the browser before starting.
5. To export to PDF: open the file with the URL fragment ?print-pdf appended (for example file:///.../FYP_PRESENTATION.html?print-pdf), then File → Print → Save as PDF.


Recommended timing (about 25 minutes total)
Section A — Slides 1 to 6 (Background, Problem, Aims, Related Work): about 4 minutes
Section B — Slides 7 to 8 (Architecture, Tech Stack): about 2 minutes
Section C — Slides 9 to 14 (AI modules: YOLO, Tracking, Coordinate, OLS, NLG): about 5 to 6 minutes
Section D — Slides 15 to 17 (Backend, Web, Mobile): about 3 minutes
Section E — Slide 18 to 20 (Live Demo with backup snapshots): about 3 minutes
Section F — Slides 21 to 23 (Testing, Detection, System Performance): about 3 minutes
Section G — Slides 24 to 27 (Discussion, Future Work, Conclusion, Thank you): about 3 minutes
Backup A to C: only show if asked during Q&A

Total target: roughly 18 to 22 minutes presentation, plus 5 to 7 minutes Q&A.


Slide-by-slide speaker tips

Slide 1 Cover
Speak slowly. State your name, project title, supervisor. Do not start details yet. Smile and look at panel.

Slide 2 Agenda
Point at the agenda for two seconds. Do not read every item. Say one sentence such as “I will move from problem and design through implementation, demo and results.”

Slide 3 Background and Motivation
Anchor in Hong Kong context. Mention the three-feed cognitive limit as the “why”. Time about 35 seconds.

Slide 4 Problem Statement
Six pain points map to features later. Read three of them confidently and gesture at the rest.

Slide 5 Aims and Objectives
Read the seven objectives in groups of two or three. Do not over-explain — they will be evaluated against your results.

Slide 6 Related Work
Do not read the whole table. Say “We compared three families of approaches: detection, tracking, prediction, and NLG. The chosen rows are highlighted — and each was a deliberate trade-off, not a default.”

Slide 7 System Architecture
Use your cursor or laser pointer once: cameras → handler → backend → console plus mobile. One sentence per arrow.

Slide 8 Technology Stack
Stress two words: open-source and CPU-only. That sets up several later defences.

Slide 9 YOLOv8s
Briefly describe the three architecture parts; show the code snippet so panel sees this is a real implementation, not theory.

Slide 10 Model Selection
Say “We picked YOLOv8s for the best CPU trade-off — RT-DETR is more accurate but mandates a GPU.”

Slide 11 ByteTrack
Two key numbers — 91.3 percent ID consistency and the byte-association idea. Avoid going into Kalman filters unless asked.

Slide 12 Coordinate Transformation
Show the math but explain in plain English: pixels become real-world places that supervisors can act on.

Slide 13 OLS Regression
Lead with the practical question “why not LSTM” — answer with interpretability, no training data, microsecond latency, R² confidence.

Slide 14 NLG
Lead with the practical question “why not ChatGPT” — answer with zero hallucination, sub-millisecond, deterministic, no external API.

Slide 15 Backend
Highlight that REST and WebSocket share one port. The code snippet shows the actual emit payload.

Slide 16 Web Console
Stress the design choice “no auto-pan/zoom on detection updates” — that prevents map fighting in multi-zone deployments.

Slide 17 Mobile App
Mention the brief change from React Native to native Kotlin and frame it as a documented engineering decision, not a flaw.

Slide 18 Live Demo title slide
Switch to your browser at this point. Time-box yourself to 3 minutes. Refer to the demo script in PPT_SCRIPT_10MIN_EN.md if you forget.

Slides 19 and 20 Demo Backup
Use only if the live system fails or you are running short on time. They cover the same content as the live demo.

Slide 21 Testing Methodology
Show the testing pyramid. Be honest about ground truth being limited to 50 frames manually labelled.

Slide 22 Detection Results
Lead with the four KPIs in the box. Mention that the operating point favours recall — a documented policy choice, not a bug.

Slide 23 System Performance
The single most important sentence in the whole talk: “OLS detected rising trends 15 to 25 seconds before the same pattern was visible to the human eye.” Pause after this.

Slide 24 Discussion and Limitations
Two columns — limitations on the left, lessons on the right. Saying limits openly improves credibility.

Slide 25 Future Work
One sentence per item. Shows roadmap maturity.

Slide 26 Conclusion
Read the four bullets clearly. End with the tagline: “Monitoring isn’t just watching — it’s directing.”

Slide 27 Thank you and Q&A
Stand still. Say thank you. Take a breath. Invite the first question.

Backup slides A B C
Hidden after Q&A. Use only if a panel member asks about PR curve, model selection, or database schema. They are short, sharp, and visual.


Q&A defence (English one-liners)

Q: Your detection accuracy is only 84.7 percent recall — is that good enough?
A: We tuned on a precision-recall curve and chose to favour recall, because in safety contexts missing a real incident is worse than checking on a false alarm. The PR backup slide shows the operating point.

Q: Why YOLOv8s and not the latest model?
A: We optimised for sub-second updates on ordinary CPU hardware. The model selection backup shows the trade-off — RT-DETR is more accurate but needs a GPU; YOLOv8s is the sweet spot for a venue without specialised hardware.

Q: Why a simple linear regression for prediction?
A: Our horizon is short — only the next few minutes — and we have only 20 to 30 recent observations at any moment. OLS is interpretable, instantaneous, and gives an R² confidence indicator. LSTM is on the roadmap once we have long labelled time-series from real sites.

Q: Why not use a large language model for the event descriptions?
A: For safety-critical wording we need zero hallucination, predictable latency, and no external API. A template generator gives deterministic output every time. Boring is exactly what an operations log needs.

Q: Why SQLite and not PostgreSQL?
A: SQLite is sufficient for a single control room with a small number of clients. The SQLAlchemy ORM layer makes the migration to PostgreSQL trivial when multi-operator scale is required.

Q: What about privacy and the Personal Data Privacy Ordinance?
A: The current prototype does not implement face anonymisation. It is on the future-work list as a Gaussian face-blur preprocessing step before frames are stored or streamed, which would bring the system in line with PD(P)O for production deployment.

Q: How did you handle multiple cameras on macOS?
A: OpenCV imshow cannot run from background threads on macOS, so we added a headless flag. The multi-camera orchestrator runs each VideoStreamHandler thread headless and routes only data through Flask, while the live monitor in the web console renders MJPEG.


Why these design choices for the slideshow

1. Reveal.js, not PowerPoint
   Reveal.js renders in any browser, can be exported to PDF, supports HD resolutions, and handles speaker notes natively. It avoids the formatting drift that often happens when a .pptx file is opened on a different machine. It is also version-controllable as a single text file.

2. Dark theme with blue accent
   FYP defences are usually held in rooms with bright projectors. A dark background reduces glare for the panel; a single accent colour (blue) keeps emphasis consistent throughout the deck.

3. Two-column card layout instead of long bullet lists
   The eye reads paired short statements faster than long bullet lists. Most slides use the two-col CSS class so the audience grasps each slide in under five seconds.

4. KPI tiles for results
   Results slides use big numbers in tile format. Panel members remember 84.7 percent recall and 0.829 F1 better than text.

5. Code snippets shown only where they add credibility
   The model.track() snippet on the YOLO slide and the socketio.emit snippet on the backend slide prove that these are real implementations, not slideware. Code is otherwise avoided to save time.

6. Math is rendered as inline blocks, not images
   OLS and coordinate-transform formulas are rendered in HTML so they remain crisp at any zoom. The audience reads math faster when it is set apart from prose.

7. Backup slides isolated at the end
   PR curve detail, model selection detail, and database schema are after the “Thank you” slide so they appear only if pulled up during Q&A. This keeps the main flow lean while giving the speaker confident answers to deep questions.

8. Live demo titled slide acts as a hand-off
   Slide 18 is intentionally minimal — just the words “Live Demo”. It serves as a clear visual cue that you are switching contexts, and gives you a moment to alt-tab to the browser without rushing.

9. Demo backup screenshots are real
   Slides 19 and 20 use the actual screenshots captured from the running system. If the live demo fails, the audience still sees the same content with the same data — credibility is preserved.

10. Tagline at conclusion
    Ending with “Monitoring isn’t just watching — it’s directing” gives the panel a memorable phrase that can be quoted in their evaluation discussion.

11. Speaker notes embedded with aside class notes
    Pressing S during the presentation opens a clean speaker view. The notes are concise — three to five lines per slide — so the speaker glances rather than reads.

12. Number of slides — about 27 main plus 3 backup
    For a 20-minute defence this gives roughly 45 seconds per slide, which is the natural pace for academic presentation. Less leaves panel feeling rushed; more leaves them feeling lectured.


How to practise

1. First pass: read the speaker notes aloud, do not look at the slides. This embeds the script.
2. Second pass: present to an empty room with timer running. Note any slide longer than 60 seconds.
3. Third pass: present to one friend who knows nothing about the project. Their feedback exposes jargon you cannot see.
4. Final pass: present at the actual machine and projector, with the live demo. Confirm WebSocket reconnects after laptop sleep.


File cross-reference

docs/FYP_PRESENTATION.html — the slideshow itself
docs/FYP_PRESENTATION_GUIDE.md — this file (delivery + rationale)
docs/PPT_SCRIPT.md — long-form pitch script (judge-friendly)
docs/PPT_SCRIPT_MEDIUM.md — medium pitch script
docs/PPT_SCRIPT_EASY.md — short pitch script
docs/PPT_SCRIPT_10MIN_EN.md — 5-minute talk plus 5-minute demo
docs/INTERIM_REPORT.md — interim engineering report
docs/COMPETITION_REPORT.html — competition paper
docs/FULL_REPORT.html — final IBSP-style report

End of guide.
