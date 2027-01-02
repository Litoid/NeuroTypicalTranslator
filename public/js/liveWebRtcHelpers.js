// made by alienGraphs | WebRTC ICE gathering, SDP signaling, and event-channel dispatch helpers

import { normalizeLiveCard } from './cardNormalizer.js';

// ===== CONSTANTS =====
export const ICE_GATHER_TIMEOUT_MS = 2_500;
export const CONNECT_TIMEOUT_MS = 15_000;
export const IDLE_HANGUP_MS = 90_000;
export const MAX_SCTP_PAYLOAD_CHARS = 62_000;
export const DECODE_NOW_PROMPT =
  'Decode the most recent spoken utterance now and immediately call emit_translation_card.';

// ===== ICE GATHERING =====
export function waitForIceGathering(pc, timeoutMs = ICE_GATHER_TIMEOUT_MS) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      pc.removeEventListener('icegatheringstatechange', onState);
      clearTimeout(timer);
      resolve();
    };
    const onState = () => {
      if (pc.iceGatheringState === 'complete') finish();
    };
    const timer = setTimeout(finish, timeoutMs);
    timer.unref?.();
    pc.addEventListener('icegatheringstatechange', onState);
  });
}

// ===== SDP SIGNALING =====
export async function postWebRtcOffer({ webrtcUrl, authToken, offerSdp }) {
  const res = await fetch(webrtcUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': authToken,
    },
    body: JSON.stringify({ offer_sdp: offerSdp }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.answer_sdp) {
    const msg = data?.error?.message || `Live voice signaling failed (HTTP ${res.status}).`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data.answer_sdp;
}

// ===== FUNCTION CALL DISPATCH =====
export function dispatchLiveFunctionCall(session, event) {
  const { call_id: callId, name } = event;
  let args = event.arguments || {};
  if (typeof args === 'string') {
    try {
      args = JSON.parse(args);
    } catch {
      args = {};
    }
  }
  if (name === 'emit_translation_card') {
    const card = normalizeLiveCard(args, {
      contextPreset: session.contextPreset,
      thinkingLevel: session.thinkingLevel,
      source: 'gemini_live',
      fallbackLiteral: session.lastFinalTranscript || '(Live spoken utterance)',
    });
    session.onCard(card);
    session.sendEvent({
      event_type: 'function_result',
      call_id: callId,
      name,
      is_error: false,
      result: { displayed: true, whisper_enabled: session.whisperEnabled },
    });
    return;
  }
  if (typeof session.onToolCall === 'function') {
    const handled = session.onToolCall({ name, args, callId });
    if (handled !== false) {
      session.sendEvent({
        event_type: 'function_result',
        call_id: callId,
        name,
        is_error: false,
        result: { displayed: true },
      });
      return;
    }
  }
  session.sendEvent({
    event_type: 'function_result',
    call_id: callId,
    name,
    is_error: true,
    result: { error: `Unsupported tool: ${name}` },
  });
}
