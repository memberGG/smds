SMDS — 10-Minute Pitch (English)

5 min talk · 5 min live demo. Inspire first, demo second, save tech for Q&A.


Part A — Five-minute spoken presentation (about 750 to 900 words at calm pace)

Use 12 slides from PPT_SCRIPT.md or a trimmed 8-slide deck: Slides 1 to 3, 5 to 6 (optional one chart), 7 to 8, 10, 12 if you need to cut time.
Below is wording only. Advance slides when you see [Slide].


[Slide 1] Opening — pain they already feel (45 to 60 s)

Good morning. Imagine you’re the duty supervisor on a busy evening. You have dozens of cameras — but one pair of eyes. Research and real operations both tell us the same thing: attention doesn’t scale. You miss things not because people are careless — because human bandwidth is finite.

When something does go wrong, teams still fall back on radios and phone calls. That’s slow, details get lost in translation, and after the fact it’s hard to prove who was sent where and whether they arrived.

Our message today is simple. We want to move CCTV from passive watching to active command: see clearly, dispatch fast, and track every move — in one workflow.


[Slide 2] Why screens alone don’t run the floor (45 s)

So what breaks today?

First: overload — nobody can truly “watch” twelve feeds at full quality.
Second: lag — verbal handoffs are messy under stress.
Third: reactivity — by the time a crowd problem is obvious on screen, you’re often already late.
Fourth: weak accountability — without a digital trail, post-incident review is guesswork.

We’re not here to replace humans. We’re here to give them a repeatable process instead of luck.


[Slide 3] Our answer in one line (45 s)

We built the Smart Monitoring and Dispatch System — SMDS for short.

Think of it in three phrases: clear to read, easy to dispatch, simple to track.

Clear to read: the console turns raw video into a map you can read at a glance, plus plain-language summaries — not a wall of numbers.
Easy to dispatch: supervisors dispatch tasks from the map — one action, one record.
Simple to track: field staff use a mobile app — they get the task, navigate, and their position comes back to the same map so the control room always knows who is where.

That’s the end-to-end story — video, map, language, dispatch, and mobile — connected, not separate tools.


[Slide 4] Video and map stay linked (40 s)

Here’s the idea that matters for operations: what you see on camera is tied to where it is in the real world.

We’re not asking supervisors to guess “somewhere near Block B.” Detections land on a live map, zone by zone, camera by camera — so when you send someone, you send them to a place, not a vague direction.

Multiple areas can run at once without turning the map into chaos — because each camera has its own footprint on the map.


[Slide 5] Lightweight credibility — we engineered for the field, not the lab (50 s)

I’ll keep the technology light on stage — details are for questions.

To run in real time on ordinary PCs — no expensive GPU farm — we compared detection approaches and chose what gives the best balance of speed and reliability for live use. We’re not chasing the biggest model on a leaderboard; we’re chasing something a venue can actually deploy.

We also tuned alerts using precision–recall analysis — so the system doesn’t miss real events and doesn’t cry wolf until nobody trusts it. The exact curves and numbers — happy to walk through in Q&A.


[Slide 6] Two “smart” layers supervisors actually feel (50 s)

Beyond “how many people now,” we show where the trend is heading — so you can stage staff earlier, when it’s cheaper than reacting after a crush.

And we turn cold metrics into one short operational sentence — the kind of line you’d put in a duty log: what zone, how serious, what to do next. Predictable wording — because in safety, boring is a feature, not a bug.


[Slide 7] Why this deserves your support — three reasons (40 s)

First: full value chain — video to map to dispatch to mobile — not a single gimmick.
Second: evidence-backed choices — we can show how we tuned and why — not slogans.
Third: deployable — it runs on everyday hardware, with a clear English UI — built for real operations.

Our next step is straightforward: more real venues, more operator feedback — until the workflow is boringly reliable — which is exactly what you want in security.


[Slide 8] Bridge to demo (15 s)

Let me show you it running — real screens, not concept art. After that, we’re happy to take technical questions — we’ve brought the charts and numbers for anyone who wants to go deeper.

Thank you — and let’s switch to the live demo.


Part B — Five-minute live demo (scripted walkthrough)

Setup before you speak: Backend + frontend + YOLO (or pre-recorded video if live inference is risky). Browser at http://localhost:3000, logged in as operator. Have Slide 9 screenshot as backup if live fails.

Segment 0:00 to 0:30 — Show: Full dashboard + map (ss_map_full or live).
Say: “This is our control console. On the left you see live statistics — tasks, staff, detections. The centre is the map — two camera zones in our test estate. Each zone shows how many people we’re seeing right now.”

Segment 0:30 to 1:15 — Show: Zoom map / heatmap if on (ss_map_zoomed).
Say: “These green dots are live detections mapped to coordinates — not random decoration. The heatmap builds up where activity concentrates. The point is: supervisors see space, not just pixels.”

Segment 1:15 to 2:00 — Show: Live YOLO window OR split map + annotated video (ss_live_yolo / real).
Say: “On the monitoring feed, you see bounding boxes on real footage — this is the same moment reflected on the map. I’m emphasising again: this is our working prototype, not a mock-up.”

Segment 2:00 to 2:45 — Show: AI Panel Crowd Prediction (ss_ai_crowd_prediction).
Say: “Here’s trend, not just a snapshot. We show current count, a short-horizon prediction, and a plain-language line — so the question isn’t only ‘how many now?’ but ‘is it building up?’ Earlier dispatch is cheaper than late reaction.”

Segment 2:45 to 3:30 — Show: AI Panel Event descriptions + optional Demo mode (ss_ai_events_demo).
Say: “These are automatic briefings — zone, severity, recommended action. In demo mode we can show all severity levels for judging — in live mode it’s tied to real detections. Duty officers get one paragraph, not a spreadsheet row.”

Segment 3:30 to 4:15 — Show: Congestion widget (ss_congestion_slider) optional.
Say: “Operators can also override congestion for training or demos — the UI stays honest about what’s live versus what’s simulated.”

Segment 4:15 to 4:50 — Show: Dispatch if safe live OR describe + screenshot.
Say: “From the map, a supervisor can create a task — who, where, priority. The field officer’s phone gets it; their GPS comes back here. That’s closed-loop operations.”

Segment 4:50 to 5:00 — Freeze on best frame.
Say: “That’s the product — map, language, prediction, dispatch, mobile. Questions welcome — we have PR curves, model comparison, and architecture ready for anyone who wants the deep dive.”

If something crashes during demo:
“We’re switching to a captured run — same system, same build — so you still see real output.” (Show system_screenshot_real.png.)


Q&A ammo — one-liners (English)

Topic: Accuracy / false alarms
“We tuned on a precision–recall curve. At our operating point, recall is about eighty-five percent — we bias slightly toward early warning because missing a real incident is often worse than an extra check. Happy to show the curve.”

Topic: Why YOLOv8s, not the biggest model?
“We optimised for CPU deployment and sub-second updates. Our comparison chart shows mAP versus latency — YOLOv8s is the sweet spot for field hardware, not lab leaderboard scores.”

Topic: Why linear regression for prediction, not LSTM?
“We target a five-minute horizon with only recent points. OLS is instant, interpretable, and auditable — and in our tests R² was strong enough to trust. LSTM is on the roadmap when we have long labelled series from real venues.”

Topic: Why template NLG, not ChatGPT?
“For safety-critical wording we need zero hallucination, no external API, and predictable output every time. Templates give deterministic sentences — boring, which is what you want in a control room.”


Timing cheat sheet

Part A talk: about 5:00 (adjust: drop Slides 5 to 6 charts from speech if over time)
Part B demo: about 5:00
Total: about 10:00


File cross-reference

Full slide notes: docs/PPT_SCRIPT.md
Balanced script: docs/PPT_SCRIPT_MEDIUM.md
Ultra-short: docs/PPT_SCRIPT_EASY.md

End of 10-minute English script.
