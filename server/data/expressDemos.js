// made by alienGraphs | Curated Express mode starter scenarios with offline preview cards

export const EXPRESS_DEMOS = Object.freeze([
  {
    id: 'work-unplanned-call',
    title: 'Unplanned Huddle Overload',
    subtitle: 'Work · Level 4 Overload',
    contextPreset: 'work',
    thermometerLevel: 4,
    rawThought:
      'I cannot jump on this unplanned brainstorming call right now. The open office is too loud and my brain is completely fried.',
    contextNote: 'Coworker just pinged "Got 5 mins for a quick huddle?"',
    sampleCard: {
      rawThought:
        'I cannot jump on this unplanned brainstorming call right now. The open office is too loud and my brain is completely fried.',
      summaryHeadline: 'Protect your bandwidth now and offer a clear async or later slot.',
      thermometer: {
        level: 4,
        label: 'Sensory / Emotional Overload',
        regulationTip:
          'Put on noise-canceling headphones or step somewhere quiet for 5 minutes before switching tasks.',
      },
      phrasings: [
        {
          id: 'warm_collaborative',
          style: 'Warm & Collaborative',
          phrasing:
            'I would love to help think this through — I am at capacity for a live call right now, so can you drop the main question here or grab 10 minutes after 2 PM?',
          whatItSignals:
            'Signals that you value their project and want to contribute, while steering to a format you can actually process.',
          whenToUse: 'When you want to keep teamwork warm and can engage later today.',
        },
        {
          id: 'direct_boundary',
          style: 'Direct Boundary',
          phrasing:
            'I am not available for an unplanned call right now. Please send the key points in chat and I will reply once I review them.',
          whatItSignals:
            'Signals clear focus and professional boundaries without sounding defensive or over-explaining.',
          whenToUse: 'When sensory overload is high and you need zero back-and-forth.',
        },
        {
          id: 'buy_processing_time',
          style: 'Buy Processing Time',
          phrasing:
            'I need about 30 minutes to wrap up and reset before I can give this real attention — can I check back in at the top of the hour?',
          whatItSignals:
            'Signals reliability and respect for their time, because you gave a concrete follow-up window.',
          whenToUse: 'When you might be able to talk shortly after decompressing.',
        },
      ],
      doubleEmpathyBridge: {
        neurodivergentNeed:
          'Predictable transitions and lower sensory noise so your working memory stays intact.',
        neurotypicalTakeaway:
          'Coworkers often ask for quick calls to feel connected; offering a concrete alternative reassures them you are not brushing them off.',
        bridgeNote:
          'Needing written prep or a scheduled slot is a valid work style, not a lack of teamwork.',
      },
      rehearsalPrompt: 'Hey, got five minutes for a quick brainstorming huddle right now?',
    },
  },
  {
    id: 'partner-vent-or-fix',
    title: 'Venting vs. Problem-Solving',
    subtitle: 'Partner · Level 3 Rising Load',
    contextPreset: 'partner',
    thermometerLevel: 3,
    rawThought:
      'When you vent for 20 minutes I do not know if you want solutions or just listening, and I freeze up trying not to say the wrong thing.',
    contextNote: 'Partner had a rough day and is talking rapidly about work stress.',
    sampleCard: {
      rawThought:
        'When you vent for 20 minutes I do not know if you want solutions or just listening, and I freeze up trying not to say the wrong thing.',
      summaryHeadline: 'Name your care upfront and ask directly for the mode they want.',
      thermometer: {
        level: 3,
        label: 'Rising Load',
        regulationTip:
          'Drop your shoulders and exhale slowly — asking for clarity removes the guesswork causing you to freeze.',
      },
      phrasings: [
        {
          id: 'warm_collaborative',
          style: 'Warm & Collaborative',
          phrasing:
            'I really care about how hard today was. Would it feel better right now if I just listen and sit with you, or do you want to brainstorm fixes together?',
          whatItSignals:
            'Signals deep care and attunement while inviting them to state the exact support mode explicitly.',
          whenToUse: 'When you have enough emotional energy to stay present once the goal is clear.',
        },
        {
          id: 'direct_boundary',
          style: 'Direct Boundary',
          phrasing:
            'I want to be here for you, and I get overwhelmed guessing what you need. Tell me directly if you want listening or advice.',
          whatItSignals:
            'Signals honesty and commitment to getting it right rather than pulling away.',
          whenToUse: 'When you want to establish an explicit household norm for future vents.',
        },
        {
          id: 'buy_processing_time',
          style: 'Buy Processing Time',
          phrasing:
            'I hear that today was really tough and I want to listen well. Can I take 5 minutes to decompress first so I can be fully present?',
          whatItSignals:
            'Signals that you take their feelings seriously enough to show up regulated.',
          whenToUse: 'When your own sensory cup is already nearly full.',
        },
      ],
      doubleEmpathyBridge: {
        neurodivergentNeed:
          'Explicit expectations so you do not burn energy guessing hidden conversational rules.',
        neurotypicalTakeaway:
          'Hearing that you care before asking a logistical question prevents them from feeling like a burden.',
        bridgeNote:
          'Freezing up is a sign of trying hard to get it right, not a lack of empathy.',
      },
      rehearsalPrompt:
        'Today was honestly a disaster at work and nobody listened to a single thing I said.',
    },
  },
  {
    id: 'friends-leave-early',
    title: 'Leaving a Loud Party Early',
    subtitle: 'Friends · Level 4 Overload',
    contextPreset: 'friends',
    thermometerLevel: 4,
    rawThought:
      'I want to leave this party early because the music is physically hurting my ears, not because I am upset with anyone.',
    contextNote: 'At a close friend birthday gathering, loud bass and crowded room.',
    sampleCard: {
      rawThought:
        'I want to leave this party early because the music is physically hurting my ears, not because I am upset with anyone.',
      summaryHeadline: 'Affirm the friendship warmly and exit cleanly without guilt.',
      thermometer: {
        level: 4,
        label: 'Sensory / Emotional Overload',
        regulationTip:
          'Step outside for fresh air as soon as you send or say your goodbye — do not linger for extra rounds.',
      },
      phrasings: [
        {
          id: 'warm_collaborative',
          style: 'Warm & Collaborative',
          phrasing:
            'I am so glad I got to celebrate with you! My ears are hitting their noise limit, so I am heading home to recharge — let us grab quiet coffee soon.',
          whatItSignals:
            'Signals genuine affection and reassures them your early exit is about noise, not them.',
          whenToUse: 'When saying goodbye directly to the host or a close friend.',
        },
        {
          id: 'direct_boundary',
          style: 'Direct Boundary',
          phrasing:
            'I had a great time seeing you, and I need to head out now because the volume is too loud for me. Talk soon!',
          whatItSignals:
            'Signals friendly clarity without inviting persuasion to stay longer.',
          whenToUse: 'When you need a quick, firm exit right away.',
        },
        {
          id: 'buy_processing_time',
          style: 'Buy Processing Time',
          phrasing:
            'I am stepping outside for 10 minutes to give my ears a break — I will text you from the porch if I decide to head home.',
          whatItSignals:
            'Signals that you are taking care of yourself rather than disappearing without a word.',
          whenToUse: 'When you want to test if a brief quiet break is enough before leaving.',
        },
      ],
      doubleEmpathyBridge: {
        neurodivergentNeed:
          'Immediate relief from physical auditory pain before sensory overload escalates.',
        neurotypicalTakeaway:
          'One warm sentence ("so glad I saw you") removes the worry that they did something wrong.',
        bridgeNote:
          'Leaving early to protect your nervous system lets you stay genuinely connected to friends long-term.',
      },
      rehearsalPrompt: 'Wait, are you heading out already? Did everything go okay tonight?',
    },
  },
]);
