# NeuroTypicalTranslator

> A calm, neurodivergent-affirming two-way social-pragmatics translator built for the **Build the Future with the Gemini API: New Year Virtual Hackathon**.

NeuroTypicalTranslator helps autistic and neurodivergent individuals dissect literal instructions, tone, and optional visual cues into plain-language **possibilities with confidence cues** (never mind-reading), **face-saving clarifying questions**, and **2–3 clear response options with what each signals** — grounded in Dr. Tony Attwood's clinical pragmatic-communication strategies and the Double Empathy framework.

## All 4 Phases Implemented
- **Phase 1 — Multimodal Replay & Paste Decoder (`/api/decode`)**: Powered by **`gemini-helium`** (`thinkingLevel: low` by default, switchable to `medium`), supporting text quotes, voice notes, audio/video clips, and screenshots + 4 interactive Demo Scenarios.
- **Phase 2 — Live Listen (`/api/live/session`)**: Native WebRTC **`gemini-live-1`** (`store: false`), ephemeral tokens, silent visual translation cards, 1-tap Camera visual cues, and optional Earpiece Whisper.
- **Phase 3 — Express & Live Rehearse (`/api/express`)**: Raw thought + Attwood **Emotional Thermometer (1–5)** -> 3 authentic phrasings (Warm, Direct Boundary, Buy Time) + Double Empathy bridge + voice role-play rehearsal with calm post-turn coaching.
- **Phase 4 — Saved Social Autopsy, Personal Phrasebook & Cloud Run Deploy**:
  - Instant no-login use preserved for **Decode**, **Live**, and **Express**.
  - Optional **Firebase Auth (Google Sign-In)** + **Firestore Enterprise** (`neurotypical-translator-db`, Starter Tier `--free-tier-limited`) powering the **Saved** tab.
  - 1-tap Save for **text-only** Decoded cards, Express phrasings, favorite clarifying questions, custom personal scripts, reflection notes, and synced sensory preferences (Calm / Dark / Depth) — strictly **zero raw audio or video stored**.
  - Owner-scoped `firestore.rules` audited by `firebase-rules-auditor` (4/5) and deployed alongside Google Cloud Run (`--no-build`, `nodejs22`, no Dockerfile).

## Local Development (Zero Dependencies)
```bash
cp .env.example .env
# Add GEMINI_API_KEY to .env (or paste a session-only key in Settings)
npm start
```

## Quality Gates
```bash
npm run check
npm test
npm run audit
```
