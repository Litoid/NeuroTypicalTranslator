# NeuroTypicalTranslator — Hackathon Submission Writeup

> **Event:** Build the Future with the Gemini API: New Year Virtual Hackathon
> **Live App:** [https://nt-translator.cloud.run](https://nt-translator.cloud.run)
> **Repository:** [https://github.com/Litoid/NeuroTypicalTranslator](https://github.com/Litoid/NeuroTypicalTranslator)

---

## Inspiration

For many autistic and neurodivergent people, everyday communication with neurotypical colleagues, partners, and friends carries an exhausting hidden tax. A manager says *"That's an interesting approach — let's circle back"* or a partner says *"No, it's fine, do whatever you want,"* and the literal words point in one direction while vocal tone, pacing, and unspoken social rules point in another.

Existing AI tools tend to make this worse: they claim to "mind-read" with false 100% certainty, pressure neurodivergent users to mask harder, or dump walls of overwhelming text in the middle of an already stressful moment.

Inspired by **Dr. Tony Attwood's** clinical pragmatic-communication frameworks (Social Autopsy, the Emotional Thermometer, and Energy Accounting) and **Damian Milton's Double Empathy Problem**, we built **NeuroTypicalTranslator**: a calm, sensory-safe, two-way communication bridge that treats neurodivergent directness as valid — translating neurotypical subtext *in* and authentic neurodivergent intent *out* without judgment or masking.

---

## What it does

NeuroTypicalTranslator is an installable, mobile-first PWA (`https://nt-translator.cloud.run`) organized around four calm workflows:

1. **Decode (Multimodal Replay & Paste)**:
   - Paste a message, record a voice note, upload an audio/video clip, or attach a conversation screenshot.
   - Powered by **`gemini-helium`** (with adjustable `thinkingLevel: low` for speed or `medium` for layered sarcasm), it renders a structured **Translation Card**:
     - **Literal Words** cleanly separated from interpretation
     - **Observable Delivery Cues** tagged by source (`text`, `audio`, `visual`)
     - **Ranked Possible Meanings** with calibrated confidence cues (`10–85%` — strictly never 100% mind-reading) and concrete cue evidence
     - **Face-Saving Clarifying Questions** with 1-tap copy so you can verify safely instead of guessing
     - **2–3 Authentic Response Options** explaining explicitly what each phrasing signals
     - **Collapsible Attwood Lens** (Pragmatic pattern, Double Empathy bridge, Energy Accounting tip)
2. **Live Listen (Real-Time WebRTC Companion)**:
   - Streams live audio (plus optional 1-tap Camera visual cues) directly to **`gemini-live-1`** over native WebRTC with `store: false` and server-minted ephemeral tokens.
   - Emits silent, scannable visual Translation Cards via structured tool calls — with an optional discreet **Earpiece Whisper** toggle so you stay present without sensory overload.
3. **Express & Live Rehearse (Two-Way Translation + Voice Role-Play)**:
   - Type a raw thought and set Dr. Attwood's **Emotional Thermometer (1–5)** to match your current nervous-system load.
   - Generates **3 authentic phrasings** (*Warm*, *Direct Boundary*, *Buy Time*) plus a Double Empathy bridge that protects your intent without forcing masking.
   - Tap **Rehearse Out Loud** to practice the conversation live with **`gemini-live-1`** playing your manager, partner, or friend, followed by calm, structured post-turn coaching.
4. **Saved Social Autopsy & Personal Phrasebook (Optional Sync)**:
   - Instant, zero-login access is preserved for Decode, Live, and Express.
   - Signing in with optional **Google Sign-In** unlocks a private **Firestore Enterprise** journal for saving text-only decoded cards, favorite clarifying questions, custom scripts, reflection notes, and synced sensory preferences (Light/Dark, **Calm / Low-Stim Mode**, and thinking depth) — with **zero raw audio or video ever persisted**.

---

## How we built it

- **Zero-Dependency Node 22 Backend on Google Cloud Run**: Built entirely on Node 22 native APIs (`node:http`, `fetch`, ESM) with zero `npm` runtime dependencies and deployed source-first (`--no-build`, `nodejs22`) to **`https://nt-translator.cloud.run`**.
- **Dual Gemini Architecture**:
  - **`gemini-helium` (REST)** with strict JSON schemas and configurable `thinkingLevel` (`low` / `medium`) for multimodal `/api/decode` and `/api/express`.
  - **`gemini-live-1` (Native WebRTC)** via `/api/live/session` minting short-lived ephemeral tokens (`store: false`) so the browser negotiates SDP + DataChannel directly with Gemini Live for low-latency audio/video and tool-call cards.
- **Privacy-First BYOK + Ephemeral Media**: Users can bring their own Gemini API key in Settings; it stays in memory for the current browser session only (`x-gemini-api-key` header) and is never written to `localStorage` or Firestore. Raw voice notes, audio clips, and camera frames are never persisted.
- **Hardened 5/5 Firestore Enterprise Security**: Owner-scoped `firestore.rules` on a named Firestore Enterprise database (`neurotypical-translator-db`), enforcing strict field allowlists, immutable ownership/timestamps, character limits, and zero media fields — independently audited to **5/5**.
- **Sensory-First Mobile PWA**: Vanilla ES modules and modular CSS tokens crafted for `390×844` portrait/landscape and desktop, complete with `manifest.json`, vector SVG icon, Calm / Low-Stim mode, and strict repository quality gates (`npm run check`, `npm test`, `npm run audit` enforcing `<= 400 LOC` per file).

---

## Challenges we ran into

- **Preventing "AI Mind-Reading"**: LLMs naturally over-commit to a single confident interpretation of social subtext. We engineered Attwood-grounded system prompts and strict response normalizers that clamp confidence scores to `10–85%`, require observable cue evidence for every interpretation, and always surface a face-saving clarifying question.
- **Real-Time Multimodal Without Sensory Overload**: Streaming live audio and camera frames into `gemini-live-1` while keeping the UI calm on a phone screen required strict tool-call card throttling, silent visual output by default, and a 1-tap Camera toggle rather than an always-on video feed.
- **Hardening Privacy & Security Rules to 5/5**: Getting Firestore rules to block any accidental media storage, enforce server-time invariants (`createdAt == request.time`), and validate bounded string arrays without breaking the Firebase Web SDK took iterative auditing and strict schema alignment between `firebaseClient.js` and `firestore.rules`.

---

## Accomplishments that we're proud of

- **True Two-Way Double Empathy Bridge**: Not just decoding neurotypical subtext, but translating neurodivergent needs outward via the Emotional Thermometer and practicing them out loud in real time.
- **Zero-Dependency Production Stack**: The entire backend runs on pure Node 22 with zero external runtime packages, passing automated unit/integration tests and a strict `<= 400 LOC`/file static audit across every module.
- **5/5 Independently Audited Security Rules + Live Custom Domain**: Deployed live at `https://nt-translator.cloud.run` as an installable PWA with instant no-login exploration and session-only BYOK support.

---

## What's next for NeuroTypicalTranslator

- **Offline Phrasebook Caching**: Service-worker caching so saved clarifying questions and high-stress boundary scripts are reachable in 1 tap even without signal.
- **Partner & Workplace Bridge Packs**: Community-vetted context presets for medical appointments, academic advising, and neurodiverse couples communication.
- **Wearable / Watch Haptic Cues**: Ultra-discreet glanceable confidence pills and clarifying prompts on smartwatches during in-person meetings.

---

## 3-Minute Demo Beat Sheet

| Time | Segment | What to Show on `https://nt-translator.cloud.run` |
| :--- | :--- | :--- |
| **0:00–0:30** | **The Hook & Sensory-First UI** | Open `nt-translator.cloud.run` on mobile/desktop. Highlight instant no-login access, toggle **Calm / Low-Stim Mode** and **Dark Mode**, and frame the Double Empathy problem. |
| **0:30–1:15** | **Decode (`gemini-helium`)** | Tap a Demo Scenario (or paste *"That's an interesting approach — let's circle back"*). Show Literal Words vs. Observable Cues, Ranked Meanings (`10–85%`), 1-tap copy Clarifying Question, 3 Response Options, and expand the **Attwood Lens** drawer. |
| **1:15–2:00** | **Live Listen (`gemini-live-1` WebRTC)** | Switch to **Live**, start a WebRTC session (ephemeral token, `store: false`), speak an ambiguous work/partner line, and show the silent Translation Card arriving live + 1-tap Camera visual cue toggle. |
| **2:00–2:40** | **Express + Live Rehearse** | Switch to **Express**, set the **Emotional Thermometer** to `4/5`, enter a raw boundary thought, generate *Warm / Direct Boundary / Buy Time* phrasings, and launch a 15-second **Rehearse Out Loud** voice role-play with post-turn coaching. |
| **2:40–3:00** | **Saved Journal & Architecture Close** | Tap **Save** into the text-only **Saved** Social Autopsy journal (Firestore Enterprise, 5/5 rules, zero raw audio/video stored) and close on the live URL + BYOK privacy promise. |
