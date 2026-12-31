# NeuroTypicalTranslator

> **Live App:** [https://nt-translator.cloud.run](https://nt-translator.cloud.run)
>
> A calm, neurodivergent-affirming **two-way social-pragmatics translator** built for the **Build the Future with the Gemini API: New Year Virtual Hackathon**.

NeuroTypicalTranslator helps autistic and neurodivergent individuals dissect literal words, vocal tone, and optional visual cues into plain-language **ranked possibilities with calibrated confidence cues** (never 100% mind-reading), **face-saving clarifying questions**, and **2–3 authentic response options with what each signals** — grounded in Dr. Tony Attwood's clinical pragmatic-communication strategies and the Double Empathy framework.

## Architecture

```mermaid
flowchart LR
    PWA["Browser PWA<br/>Mobile-first 390×844 & Desktop<br/>Light / Dark / Calm Mode<br/>Mic · 1-Tap Camera · WebRTC"]
    CR["Node 22 Cloud Run<br/>nt-translator.cloud.run<br/>Zero dependencies · --no-build<br/>/api/decode · /api/express · /api/live/session"]
    REST["Gemini Helium REST<br/>gemini-helium<br/>Structured JSON · thinkingLevel low/medium<br/>Multimodal Decode & Express"]
    LIVE["Gemini Live WebRTC<br/>gemini-live-1 · store: false<br/>Ephemeral Token · Voice/Video/DataChannel<br/>Silent Cards & Live Rehearse"]
    FS["Firestore Enterprise + Firebase Auth<br/>neurotypical-translator-db<br/>5/5 Audited Rules · Text-Only Journal<br/>Zero Raw Audio/Video Stored"]

    PWA <-->|"HTTPS JSON + BYOK header<br/>x-gemini-api-key (session-only)"| CR
    CR <-->|"Structured REST API"| REST
    CR -->|"Mint ephemeral token<br/>(server key or BYOK)"| LIVE
    PWA <-->|"Direct WebRTC SDP + DataChannel<br/>(ephemeral token)"| LIVE
    PWA <-->|"Optional Google Sign-In<br/>Owner-scoped text-only sync"| FS
```

## Core Capabilities

- **Decode (`/api/decode` — `gemini-helium`)**: Paste text, record voice notes, upload audio/video clips, or drop conversation screenshots. Returns an Attwood-grounded Translation Card with **Literal Words**, **Observable Delivery Cues**, **Ranked Possible Meanings (10–85% confidence)**, **Face-Saving Clarifying Questions**, **2–3 Response Options**, and a collapsible **Attwood Lens** drawer. Includes 4 instant Demo Scenarios.
- **Live Listen (`/api/live/session` — `gemini-live-1` WebRTC)**: Real-time native WebRTC streaming (`store: false`) via server-minted ephemeral tokens. Emits silent visual translation cards via tool calls, supports 1-tap Camera visual cues, and offers optional Earpiece Whisper.
- **Express & Live Rehearse (`/api/express` + `gemini-live-1`)**: Pair a raw thought with Dr. Attwood's **Emotional Thermometer (1–5)** to generate 3 authentic phrasings (*Warm*, *Direct Boundary*, *Buy Time*) + a Double Empathy bridge, then practice out loud in a calm voice role-play with post-turn coaching.
- **Saved Social Autopsy & Personal Phrasebook (Optional Google Sign-In)**: Instant no-login use is preserved across Decode, Live, and Express. Signing in unlocks owner-scoped **Firestore Enterprise** (`neurotypical-translator-db`) storage with **5/5 independently audited `firestore.rules`** — saving strictly text-only cards, clarifying questions, custom scripts, reflection notes, and sensory preferences (**zero raw audio or video persisted**).
- **Installable Sensory-First PWA**: Built for `390×844` portrait/landscape and desktop, with high-contrast Light/Dark palettes, **Calm / Low-Stim Mode**, crisp icon controls, and a PWA manifest (`public/manifest.json` + `public/icon.svg`).

## Quick Start (BYOK — Bring Your Own Key)

### Option 1: Try Live Instantly (No Install)
1. Open **[https://nt-translator.cloud.run](https://nt-translator.cloud.run)**.
2. Explore the built-in **Decode** and **Express** demo scenarios immediately — no account or key required.
3. For live Gemini calls (**Decode**, **Live Listen**, **Express**, and **Live Rehearse**):
   - Tap the **Settings** gear icon in the top bar.
   - Paste your Gemini API key (from Google AI Studio).
   - Your key is kept **in-memory for the current browser session only** (`x-gemini-api-key` header) — it is never written to `localStorage`, cookies, or Firestore.

### Option 2: Run Locally (Zero Dependencies, Node 22+)
```bash
git clone https://github.com/Litoid/NeuroTypicalTranslator.git
cd NeuroTypicalTranslator
cp .env.example .env
# Optional: set GEMINI_API_KEY in .env (or paste a session-only BYOK key in Settings)
npm start
# Open http://localhost:8080
```

## Quality Gates
```bash
npm run check   # Node ESM syntax verification across server, public, scripts, tests
npm test        # Automated unit & integration test suite (node --test)
npm run audit   # Static repo audit (<= 400 LOC/file, headers, LF-only, no Dockerfile)
```

## Hackathon Submission
See [HACKATHON_SUBMISSION.md](./HACKATHON_SUBMISSION.md) for the full Devpost writeup and 3-minute demo script.
