# Smart Monitoring & Dispatch System (SMDS)
## Competition Pitch Deck — Medium Script (English)

**Between** `PPT_SCRIPT_EASY.md` (ultra-short) and `PPT_SCRIPT.md` (full detail).  
**Total time:** about **7–9 minutes** if you follow the speaker notes; trim any slide if you have a time cap.

**Style:** Still judge-friendly — explain *why* and *so what*, not code. You may name **one** method per slide in plain words (e.g. “AI detection,” “short-term forecast”) if it helps credibility.

---

### Slide 1 — Opening
**Suggested title:** Turn camera feeds into **tasks you can assign right away**

**Bullets**
- Estates, malls, events: **many cameras**, not enough eyes
- After someone spots a problem, teams still use **calls and chat** — slow, unclear who did what
- **Our flow:** video → map → readable summary → **one-click dispatch** → staff on mobile with live position

**Visual:** `docs/system_screenshot_real.png` (dark overlay ~40%)

**Speaker notes (~40 s)**  
“Control rooms already have CCTV. The gap isn’t ‘more cameras’ — it’s **speed, clarity, and accountability**. We built one workflow: what the camera sees becomes **where** on the map, **what** it means in plain language, and **who** goes there — with a trail you can review later.”

---

### Slide 2 — Why the old way falls short
**Suggested title:** **Screens alone** don’t run the floor

**Bullets**
- **Overload:** no one can watch every feed with full attention
- **Handoff noise:** verbal instructions lose detail and get misheard
- **Reactive:** hard to see a crowd **before** it peaks
- **Weak audit:** after an incident, hard to prove **who was sent where**

**Visual:** 4 simple icons (overload / phone / question mark / clipboard)

**Speaker notes (~35 s)**  
“At peak times, operations often depend on **experience and luck**. We’re not replacing humans — we’re giving them a **repeatable process**: less guessing, fewer dropped details, and a clearer record when something goes wrong.”

---

### Slide 3 — Our answer in one line
**Suggested title:** **Clear to read, easy to dispatch, simple to track**

**Bullets**
- **Web console:** hot spots on a **map** — not a wall of numbers
- **Smart summaries:** short, human-readable guidance for duty officers
- **Mobile staff:** tasks, navigation, GPS — supervisors see **who is where**

**Visual:** `assets/system_workflow_multicam_zones.png` (don’t read every box — point at “cameras → backend → console + app”)

**Speaker notes (~40 s)**  
“We designed this for **real dispatch**, not a lab demo. The supervisor gets three things: **location**, **meaning**, and **action** — who to send, and proof they’re moving. We’re not going line-by-line through the architecture; what matters is that it **deploys** as a usable system.”

---

### Slide 4 — Video and map stay connected
**Suggested title:** People on camera **map to real locations**

**Bullets**
- No more “check somewhere near block B” — the system ties **pixels to coordinates**
- **Multiple zones / cameras** stay separate on one map — no confusion
- Dispatch goal: **right person, right place, first time**

**Visual:** crop of real map from `ss_map_full.png` or workflow + one map thumbnail

**Speaker notes (~35 s)**  
“The hardest part of control-room work is turning **what you see** into **where to send help**. We bridge that gap so dispatch isn’t vague — it’s **geographic** and consistent across zones.”

**If judge asks:** “We use a calibrated view range per camera so detections land in the right area on the map.”

---

### Slide 5 — We chose what fits live operations (evidence)
**Suggested title:** We balanced **speed** and **reliability** — and we show our work

**Bullets**
- Live monitoring must feel **instant** — long delays break trust
- We **compared** candidate approaches — not every model fits **normal PCs**
- Our pick: strong accuracy **without** needing a gaming GPU on site

**Visual:** `assets/model_selection.png` — caption: “Validated trade-off, not the most expensive box”

**Speaker notes (~40 s)**  
“Some models look great on paper but are **too slow** for real-time use, or need hardware venues don’t have. We documented a **deliberate choice**: what runs on everyday machines and still meets our quality bar. The chart is our homework — not marketing.”

**If judge asks:** “We use a modern **single-stage detector** — fast enough for CPU deployment in our tests.”

---

### Slide 6 — Numbers back our tuning (trust)
**Suggested title:** A **quality curve** — we tuned alerts with evidence

**Bullets**
- Bad monitoring = **miss real events** *or* **false alarms** until nobody trusts the system
- This curve shows **where we set the sensitivity** — balance recall vs precision
- Policy angle: we lean slightly toward **early warning** — adjust wording to your ethics brief

**Visual:** `assets/pr_curve.png`

**Speaker notes (~35 s)**  
“If judges ask ‘how do you know it’s reliable?’ — this slide is the answer. We didn’t pick a magic number; we chose an operating point on a **precision–recall curve** so alerts stay **credible** under pressure.”

**If judge asks:** “You can say we favour **recall** a bit so we don’t discover problems too late — that’s a documented tuning choice.”

---

### Slide 7 — Not only “how many now” — “where it’s heading”
**Suggested title:** **Trend awareness** — don’t always dispatch one step behind

**Bullets**
- Recent counts feed a **short-horizon forecast** — rising / stable / easing
- Supervisor sees a **chart + one sentence** — no mental math under stress
- Value: **stage resources earlier** — cheaper than reacting after a crush

**Visual:** `assets/crowd_prediction_chart.png`

**Speaker notes (~40 s)**  
“Crowd problems aren’t only ‘how many people right now’ — they’re **momentum**. We give supervisors a simple trend so they can **pull response time forward**. In testing, that kind of signal appeared **before** the same pattern was obvious on raw video — that’s operational value.”

**If judge asks:** “Short-term **linear regression** on recent points — interpretable and fast; we show R² as a confidence hint.”

---

### Slide 8 — Staff shouldn’t decode spreadsheets
**Suggested title:** **Plain-language** briefings — readable and auditable

**Bullets**
- Counts + zone + severity → **one short paragraph** — what to do next
- Helps **after-action review** and reporting — not just the live moment
- Wording is **rule-based** — predictable for safety-critical use (no random AI “creativity”)

**Visual:** `assets/nlg_pipeline.png` or `assets/nlg_sample_outputs.png`

**Speaker notes (~35 s)**  
“Dashboards full of numbers slow people down when seconds matter. We generate **duty-log style** sentences: what’s happening, how serious, what action fits. It’s designed to be **boring and reliable** — that’s a feature for operations.”

---

### Slide 9 — This is real, not a mock-up
**Suggested title:** **Live proof** — map and camera together

**Bullets**
- Same moment: **annotated video** + **map dots** — end-to-end works
- Shows we built a **working prototype**, not concept art
- Supports real **multi-zone** operation

**Visual:** `docs/system_screenshot_real.png` full slide

**Speaker notes (~40 s)**  
“We show a real capture on purpose. Judges should see **integration**: detection, mapping, and UI in one product. That’s our proof of execution — not slides about slides.”

---

### Slide 10 — Why support this project
**Suggested title:** Three reasons this deserves your vote

**Bullets**
1. **End-to-end:** video → map → dispatch → mobile — not a single gimmick  
2. **Evidence-backed:** model choice + tuning curves — not slogans  
3. **Deployable:** runs on **ordinary hardware**; English UI; fits real workflows  

**Optional big numbers (pick 2 max):** e.g. “&lt;300 ms” dashboard update feel; “84.7%” recall in tests — only if you can explain in one line

**Speaker notes (~40 s)**  
“Summarising: we’re not selling one AI trick. We’re selling **less chaos, less guesswork, better accountability** — with charts that show we did the engineering seriously, and a prototype you can actually run.”

---

### Slide 11 — What’s next
**Suggested title:** Next step — **more real venues, more real data**

**Bullets**
- More cameras and field hours to sharpen alerts and workflows  
- Co-design with **actual operators** — daily use beats demo mode  
- Technical upgrades stay **incremental** — no fantasy ten-year roadmap  

**Speaker notes (~30 s)**  
“We’re ready to **iterate with real sites**: tune thresholds, train staff, measure time-to-dispatch. That’s how this moves from competition to impact.”

---

### Slide 12 — Thank you & Q&A
**Suggested title:** Thank you | Questions welcome

**Bullets**
- Closing line (optional): *“We upgrade monitoring from watching — to **commanding and coordinating**.”*
- Offer: pilot discussion, who benefits, day-one operations

**Speaker notes (~20 s)**  
“Thank you. We’re happy to discuss **who this helps**, **how you’d pilot it**, and what success would look like in the first week — not abstract theory.”

---

## Cheat sheet — jargon control

| Say this on stage | Save for Q&A |
|-------------------|--------------|
| Smart / real-time detection | YOLOv8 |
| Multi-object tracking | ByteTrack |
| Short-term trend / forecast | OLS, R² |
| Live updates to the console | WebSocket / Socket.IO |
| Backend server | Flask |

---

## Three script levels (pick one)

| File | Length | Best for |
|------|--------|----------|
| `PPT_SCRIPT_EASY.md` | ~3–4 min | Memorise fast, minimum text |
| **`PPT_SCRIPT_MEDIUM.md`** | ~7–9 min | **Balance: substance + pace** |
| `PPT_SCRIPT.md` | ~10–12 min | Full visuals, timing, anti-patterns |

---

*End of medium script.*
