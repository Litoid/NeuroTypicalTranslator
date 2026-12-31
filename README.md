# NeuroTypicalTranslator

> A calm, neurodivergent-affirming two-way social-pragmatics translator built for the **Build the Future with the Gemini API: New Year Virtual Hackathon**.

NeuroTypicalTranslator helps autistic and neurodivergent individuals dissect literal instructions, tone, and optional visual cues into plain-language **possibilities with confidence cues** (never mind-reading), **face-saving clarifying questions**, and **2–3 clear response options with what each signals** — grounded in Dr. Tony Attwood's clinical pragmatic-communication strategies and the Double Empathy framework.

## Phase 1 Implemented (`feat/phase1-foundation-decode`)
- **Multimodal Replay & Paste Decoder (`/api/decode`)**: Powered by **`gemini-helium`** (`thinkingLevel: low` by default, switchable to `medium` for layered sarcasm/ambiguity) supporting text quotes, recorded voice notes, audio clips, video clips, and conversation screenshots.
- **Full Attwood-Grounded Translation Card**:
  - **Literal Words** separated cleanly from interpretation
  - **Observable Delivery Cues** (audio/text/visual source tags)
  - **Ranked Possible Meanings** with calibrated confidence cues (`10–85%`, never 100% mind-reading) + concrete cue evidence
  - **Face-Saving Clarifying Questions** with 1-tap copy
  - **2–3 Response Options** explicitly explaining what each option signals
  - **Collapsible Attwood Lens Drawer** (Pragmatic pattern, Double Empathy bridge, Energy Accounting tip)
- **4 Interactive Demo Scenarios** (Work & Partner/Friends) with spoken delivery preview + 1-tap decode.
- **Sensory-First Mobile PWA**: `390×844` portrait & landscape + desktop layout, Light/Dark palettes, **Calm / Low-Stim Mode**, crisp icon controls, and zero raw media persisted.

## Roadmap
- **Phase 1**: Foundation, Attwood psychology engine, `gemini-helium` multimodal Decoder, 4 Demo Scenarios *(current PR)*
- **Phase 2**: Real-time **Live Listen** via `gemini-live-1` WebRTC + ephemeral tokens + silent visual cards + 1-tap Camera visual cues + optional Earpiece Whisper
- **Phase 3**: **Express & Live Rehearse** (raw feeling + Attwood Emotional Thermometer -> 3 clear phrasings + `gemini-live-1` voice role-play)
- **Phase 4**: Optional Google Sign-In + Firestore text-only Social Autopsy journal & phrasebook + Cloud Run deployment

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
