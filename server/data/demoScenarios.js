// made by alienGraphs | Curated hackathon judge demo scenarios with sample fallback cards

// ===== DEMO SCENARIOS =====
export const DEMO_SCENARIOS = Object.freeze([
  {
    id: 'work-vague-deadline',
    title: 'Vague Manager Request',
    subtitle: 'Work · Implicit urgency',
    contextPreset: 'work',
    speakerRole: 'Engineering Manager (passing by desk, rushed)',
    speechRate: 1.12,
    speechPitch: 1.02,
    quote:
      "Hey, whenever you have a spare minute, it might be worth tightening up that client deck before leadership peeks at it.",
    deliveryNote: 'Fast cadence, casual phrasing, brief glance at watch.',
    sampleCard: {
      literalWords:
        'Hey, whenever you have a spare minute, it might be worth tightening up that client deck before leadership peeks at it.',
      summaryHeadline:
        'Softened directive — likely higher priority than "whenever you have a spare minute".',
      toneMarkers: [
        { label: 'softened directive', source: 'text' },
        { label: 'rushed cadence', source: 'audio' },
        { label: 'implicit urgency', source: 'text' },
      ],
      visualCues: [],
      possibilities: [
        {
          meaning:
            'Your manager actually wants the deck polished soon (likely today), using "whenever" to avoid sounding bossy.',
          confidence: 'likely',
          confidencePercent: 72,
          evidence:
            'Mentioning "before leadership peeks at it" signals external visibility and a real deadline.',
        },
        {
          meaning:
            'It is a genuine low-priority suggestion that can wait until after your current sprint task.',
          confidence: 'possible',
          confidencePercent: 22,
          evidence:
            'Phrase "spare minute" can occasionally be literal if leadership review is days away.',
        },
        {
          meaning:
            'They noticed a specific flaw in the deck and are hinting for you to inspect it.',
          confidence: 'less_likely',
          confidencePercent: 18,
          evidence:
            '"Tightening up" is broad, so they may have a concrete slide or metric in mind.',
        },
      ],
      clarifyingQuestions: [
        {
          question:
            'Happy to tighten it up — when is leadership looking at it so I can prioritize it against my current task?',
          whyItWorks:
            'Frames the question around good planning rather than questioning authority.',
        },
        {
          question:
            'Were there specific slides you wanted tighter, or should I do a general clarity pass?',
          whyItWorks:
            'Surfaces any hidden criteria immediately so you do not overwork the wrong section.',
        },
      ],
      responseOptions: [
        {
          style: 'Warm & Clarifying',
          reply:
            'Sure thing! When does leadership look at it? I can pause my current ticket if you need it today.',
          signals:
            'Signals proactivity, teamwork, and invites an explicit deadline.',
        },
        {
          style: 'Direct & Scoped',
          reply:
            'Got it. Do you need that by end of day, or is tomorrow morning okay? Any specific slide to focus on?',
          signals:
            'Signals clear executive organization and respects both schedules.',
        },
        {
          style: 'Buy Processing Time',
          reply:
            'Thanks for flagging — let me check my queue and message you in 10 minutes with a timing check.',
          signals:
            'Signals conscientiousness while giving you quiet space to review.',
        },
      ],
      attwoodLens: {
        patternName: 'Implicit Directive (Hidden Curriculum)',
        pragmaticBreakdown:
          'In many workplaces, managers wrap instructions inside politeness cushions ("whenever you have a minute", "might be worth") to soften hierarchy.',
        doubleEmpathyNote:
          'Literal interpretation hears optional timing; asking for the exact deadline bridges both styles cleanly.',
        energyTip:
          'Clarifying priority up front prevents hours of silent guessing and protects your focus energy.',
      },
    },
  },
  {
    id: 'partner-im-fine',
    title: 'Partner "I\'m Fine"',
    subtitle: 'Partner · Emotional bid',
    contextPreset: 'partner',
    speakerRole: 'Partner (after a long day, quiet voice)',
    speechRate: 0.88,
    speechPitch: 0.92,
    quote:
      "No, honestly, I'm fine. Don't worry about it — you go ahead and work on your project.",
    deliveryNote: 'Long pause before answering, flat trailing tone, sigh.',
    sampleCard: {
      literalWords:
        "No, honestly, I'm fine. Don't worry about it — you go ahead and work on your project.",
      summaryHeadline:
        'Likely tired or hurt, trying not to burden you — gentle check-in helps more than immediate fixes.',
      toneMarkers: [
        { label: 'guarded / flat tone', source: 'audio' },
        { label: 'hesitation pause', source: 'audio' },
        { label: 'self-minimizing', source: 'text' },
      ],
      visualCues: [],
      possibilities: [
        {
          meaning:
            'They feel drained or mildly upset and want warmth/reassurance, but feel guilty interrupting your focus.',
          confidence: 'likely',
          confidencePercent: 68,
          evidence:
            'Adding "don\'t worry about it" + "go ahead" often signals unspoken longing for connection mixed with reluctance to ask.',
        },
        {
          meaning:
            'They genuinely need quiet decompression alone right now and do not have energy to talk yet.',
          confidence: 'possible',
          confidencePercent: 32,
          evidence:
            'Low vocal energy can reflect overload rather than hidden anger at you.',
        },
        {
          meaning:
            'Something specific happened earlier that hurt them and they are unsure how to bring it up.',
          confidence: 'less_likely',
          confidencePercent: 24,
          evidence:
            'Saying "honestly" sometimes defends against an unvoiced frustration.',
        },
      ],
      clarifyingQuestions: [
        {
          question:
            'I care about you and I can pause my project for 10 minutes — would you like company, a quick vent, or quiet space right now?',
          whyItWorks:
            'Gives three concrete, zero-pressure choices so neither of you has to guess.',
        },
      ],
      responseOptions: [
        {
          style: 'Warm & Choice-Based',
          reply:
            'My project can wait. Do you want a hug and quiet company, or space to decompress for a bit?',
          signals:
            'Signals emotional care without pressuring them to explain immediately.',
        },
        {
          style: 'Direct & Gentle',
          reply:
            'You sounded a little drained just now, and I care about how you feel. No rush — I am here whenever you want to talk.',
          signals:
            'Signals attentiveness and leaves a safe open door.',
        },
        {
          style: 'Honor Literal + Check Later',
          reply:
            'Okay, I will respect your space for now — I will bring you tea in 20 minutes and check in.',
          signals:
            'Signals respect for autonomy paired with dependable care.',
        },
      ],
      attwoodLens: {
        patternName: 'Masked Emotional Bid',
        pragmaticBreakdown:
          'Many people say "I\'m fine" when they do not want to feel demanding, hoping a partner notices the tone and offers warmth voluntarily.',
        doubleEmpathyNote:
          'Taking "I\'m fine" at face value is respectful, not uncaring — offering concrete options bridges both needs.',
        energyTip:
          'Offering a clear menu ("company, vent, or quiet space") keeps your own anxiety low because you get a clear answer.',
      },
    },
  },
  {
    id: 'work-sarcastic-review',
    title: 'Ambiguous Coworker Comment',
    subtitle: 'Work · Dry sarcasm vs. praise',
    contextPreset: 'work',
    speakerRole: 'Senior Teammate (during design review)',
    speechRate: 0.96,
    speechPitch: 0.95,
    quote:
      "Well, that's certainly a bold choice to rewrite the whole module two days before launch.",
    deliveryNote: 'Slow emphasis on "certainly" and "bold", raised eyebrow.',
    sampleCard: {
      literalWords:
        "Well, that's certainly a bold choice to rewrite the whole module two days before launch.",
      summaryHeadline:
        'Likely worried about launch risk — "bold choice" is probably dry understatement, not praise.',
      toneMarkers: [
        { label: 'dry understatement', source: 'text' },
        { label: 'skeptical emphasis', source: 'audio' },
        { label: 'risk concern', source: 'text' },
      ],
      visualCues: [],
      possibilities: [
        {
          meaning:
            'They think rewriting right before launch is risky and are voicing concern indirectly.',
          confidence: 'likely',
          confidencePercent: 78,
          evidence:
            '"Certainly a bold choice" paired with "two days before launch" is classic workplace understatement for high risk.',
        },
        {
          meaning:
            'They are half-joking to break tension while still wanting reassurance about testing coverage.',
          confidence: 'possible',
          confidencePercent: 28,
          evidence:
            'Teammates sometimes use dry humor when anxious about deadlines.',
        },
      ],
      clarifyingQuestions: [
        {
          question:
            'It sounds like you might be concerned about launch risk — which edge cases would you want verified first?',
          whyItWorks:
            'Translates indirect sarcasm into concrete engineering risk management.',
        },
      ],
      responseOptions: [
        {
          style: 'Calm & Evidence-Led',
          reply:
            'Fair point on timing! I kept the interface identical and added full regression tests — want to walk through the rollback plan together?',
          signals:
            'Signals composure, engineering rigor, and openness to peer review.',
        },
        {
          style: 'Direct Risk Check',
          reply:
            'I hear the caution on timing. What specific part feels riskiest to you so we can de-risk it before launch?',
          signals:
            'Signals collaborative ownership and defuses sarcasm calmly.',
        },
      ],
      attwoodLens: {
        patternName: 'Workplace Understatement & Sarcasm',
        pragmaticBreakdown:
          'Instead of saying "I am worried this will break launch," speakers often use ironic praise ("bold choice") to soften direct conflict.',
        doubleEmpathyNote:
          'Responding to the concrete technical concern works well even if you are unsure how sarcastic they intended to be.',
        energyTip:
          'Treat indirect criticism as a data question ("what risk do you see?") rather than a personal attack.',
      },
    },
  },
  {
    id: 'friend-polite-brushoff',
    title: 'Polite Friend Brush-Off?',
    subtitle: 'Friends · Soft refusal vs. busy week',
    contextPreset: 'friends',
    speakerRole: 'Friend (text message reply)',
    speechRate: 1.0,
    speechPitch: 1.04,
    quote:
      "Ahhh my schedule is super crazy right now, let's definitely try to catch up sometime soon though!!",
    deliveryNote: 'Upbeat text, no alternative date offered.',
    sampleCard: {
      literalWords:
        "Ahhh my schedule is super crazy right now, let's definitely try to catch up sometime soon though!!",
      summaryHeadline:
        'Soft "not right now" — either genuinely overwhelmed or politely declining without offering a date.',
      toneMarkers: [
        { label: 'upbeat cushioning', source: 'text' },
        { label: 'no concrete date', source: 'text' },
        { label: 'soft deferral', source: 'text' },
      ],
      visualCues: [],
      possibilities: [
        {
          meaning:
            'They are genuinely swamped this week and cannot commit to a time yet, though they still like you.',
          confidence: 'likely',
          confidencePercent: 55,
          evidence:
            'Warm tone and exclamation marks often signal goodwill despite low bandwidth.',
        },
        {
          meaning:
            'It is a polite brush-off ("sometime soon" with no date) because they do not want to make plans right now.',
          confidence: 'possible',
          confidencePercent: 40,
          evidence:
            'Declining without suggesting an alternative day is a common neurotypical soft refusal.',
        },
      ],
      clarifyingQuestions: [
        {
          question:
            'No pressure at all! Ball in your court — text me whenever life calms down if you want to grab coffee.',
          whyItWorks:
            'Protects your dignity and puts scheduling responsibility cleanly on them.',
        },
      ],
      responseOptions: [
        {
          style: 'Warm & Ball-in-Their-Court',
          reply:
            'Totally understand, busy seasons are rough! Ping me whenever things free up and we can grab coffee.',
          signals:
            'Signals warmth, zero pressure, and healthy boundaries.',
        },
        {
          style: 'Simple & Light',
          reply:
            'Sounds good — hope the busy stretch eases up soon!',
          signals:
            'Signals friendliness without chasing.',
        },
      ],
      attwoodLens: {
        patternName: 'Soft Deferral / Polite Refusal',
        pragmaticBreakdown:
          'To avoid sounding harsh, many people replace "I cannot make it" with optimistic vague timelines ("sometime soon!").',
        doubleEmpathyNote:
          'Vague timelines can feel confusing when you prefer clear plans; handing the next step back to them removes guesswork.',
        energyTip:
          'Avoid repeated follow-ups right away — putting the ball in their court preserves your emotional energy.',
      },
    },
  },
]);
