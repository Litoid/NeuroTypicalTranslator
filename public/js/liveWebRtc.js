// made by alienGraphs | Native WebRTC client for Gemini Live Interactions (:webrtc + events DataChannel)

import { normalizeLiveCard } from './cardNormalizer.js';

// ===== CONSTANTS =====
const ICE_GATHER_TIMEOUT_MS = 2_500;
const MAX_SCTP_PAYLOAD_CHARS = 62_000;
const DECODE_NOW_PROMPT =
  'Decode the most recent spoken utterance now and immediately call emit_translation_card.';

// ===== ICE GATHERING HELPER =====
function waitForIceGathering(pc, timeoutMs = ICE_GATHER_TIMEOUT_MS) {
  if (pc.iceGatheringState === 'complete') {
    return Promise.resolve();
  }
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
    pc.addEventListener('icegatheringstatechange', onState);
  });
}

// ===== LIVE WEBRTC SESSION CLASS =====
export class GeminiLiveWebRtcSession {
  constructor(options = {}) {
    this.sessionInfo = options.sessionInfo;
    this.refreshToken = options.refreshToken || null;
    this.contextPreset = options.contextPreset || 'work';
    this.thinkingLevel = options.thinkingLevel || 'low';
    this.whisperEnabled = Boolean(options.whisperEnabled);
    this.onStatus = options.onStatus || (() => {});
    this.onTranscript = options.onTranscript || (() => {});
    this.onCard = options.onCard || (() => {});
    this.onToolCall = options.onToolCall || null;
    this.includeModelTranscript = Boolean(options.includeModelTranscript);
    this.onError = options.onError || (() => {});

    this.mediaStream = null;
    this.pc = null;
    this.dc = null;
    this.audioEl = null;
    this.muted = false;
    this.closed = false;
    this.reconnecting = false;
    this.transcripts = new Map();
    this.lastFinalTranscript = '';
  }

  async start() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Live microphone access is not supported in this browser.');
    }
    if (typeof RTCPeerConnection === 'undefined') {
      throw new Error('WebRTC is not supported in this browser.');
    }

    this.onStatus('connecting');
    this.mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: false,
    });

    this.audioEl = document.createElement('audio');
    this.audioEl.autoplay = true;
    this.audioEl.playsInline = true;
    this.syncAudioOutput();

    await this.openPeerConnection();
  }

  async openPeerConnection() {
    this.teardownPeerOnly();

    const pc = new RTCPeerConnection();
    this.pc = pc;

    for (const track of this.mediaStream.getAudioTracks()) {
      track.enabled = !this.muted;
      pc.addTrack(track, this.mediaStream);
    }

    pc.ontrack = (event) => {
      if (this.audioEl && event.streams && event.streams[0]) {
        this.audioEl.srcObject = event.streams[0];
        this.syncAudioOutput();
        this.audioEl.play().catch(() => {});
      }
    };

    const dc = pc.createDataChannel('events');
    this.dc = dc;
    dc.onmessage = (event) => this.handleDataChannelMessage(event.data);
    dc.onerror = () => {
      if (!this.closed && !this.reconnecting) {
        this.onError('Live data channel encountered a network hiccup.');
      }
    };
    dc.onclose = () => {
      if (!this.closed && !this.reconnecting) {
        this.onStatus('disconnected');
      }
    };

    pc.onconnectionstatechange = () => {
      if (this.closed || this.reconnecting) return;
      if (pc.connectionState === 'failed') {
        this.onError('Live audio connection dropped. Tap Start to reconnect.');
        this.onStatus('error');
      }
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await waitForIceGathering(pc);

    const sdp = pc.localDescription?.sdp || offer.sdp;
    const answerSdp = await this.exchangeSdp(sdp);
    if (this.closed) return;

    await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });
  }

  async exchangeSdp(offerSdp) {
    const { webrtcUrl, authToken } = this.sessionInfo;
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
      const msg =
        data?.error?.message || `WebRTC signaling failed (HTTP ${res.status}).`;
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return data.answer_sdp;
  }

  sendEvent(payload) {
    if (!this.dc || this.dc.readyState !== 'open') return false;
    const serialized = JSON.stringify(payload);
    if (serialized.length > MAX_SCTP_PAYLOAD_CHARS) return false;
    this.dc.send(serialized);
    return true;
  }

  handleDataChannelMessage(raw) {
    let event;
    try {
      event = JSON.parse(raw);
    } catch {
      return;
    }
    const type = event?.event_type;
    if (!type) return;

    if (type === 'interaction.connected') {
      this.reconnecting = false;
      this.onStatus('listening');
      return;
    }
    if (type === 'interaction.status_update') {
      const st = event.status;
      if (st === 'in_progress' || st === 'requires_action') this.onStatus('decoding');
      else if (st === 'idle') this.onStatus('listening');
      else if (st === 'failed') {
        this.onError('Live session reported a server error.');
        this.onStatus('error');
      }
      return;
    }
    if (type === 'interaction.requires_reconnection') {
      void this.handleServerReconnection();
      return;
    }
    if (type === 'output.transcript.start') {
      this.transcripts.set(event.transcript_id, {
        source: event.source || 'user',
        finalParts: [],
        interim: '',
      });
      return;
    }
    if (type === 'output.transcript.delta') {
      const entry = this.transcripts.get(event.transcript_id);
      if (!entry || typeof event.text !== 'string') return;
      if (event.transcription_type === 'interim') {
        entry.interim = event.text;
      } else {
        entry.finalParts.push(event.text);
        entry.interim = '';
      }
      this.emitTranscriptSnapshot(entry);
      return;
    }
    if (type === 'output.transcript.stop') {
      const entry = this.transcripts.get(event.transcript_id);
      if (entry) {
        const text = entry.finalParts.join('').trim();
        if (text && entry.source === 'user') this.lastFinalTranscript = text;
        this.emitTranscriptSnapshot(entry, true);
        this.transcripts.delete(event.transcript_id);
      }
      return;
    }
    if (type === 'function_call') {
      this.handleFunctionCall(event);
      return;
    }
    if (type === 'error') {
      this.onError(event?.error?.message || 'Gemini Live reported an error.');
    }
  }

  emitTranscriptSnapshot(entry, isFinal = false) {
    if (entry.source !== 'user' && !this.includeModelTranscript) return;
    const text = `${entry.finalParts.join('')}${entry.interim ? ` ${entry.interim}` : ''}`.trim();
    if (text) this.onTranscript({ text, isFinal, source: entry.source || 'user' });
  }

  handleFunctionCall(event) {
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
        contextPreset: this.contextPreset,
        thinkingLevel: this.thinkingLevel,
        source: 'gemini_live',
        fallbackLiteral: this.lastFinalTranscript || '(Live spoken utterance)',
      });
      this.onCard(card);
      this.sendEvent({
        event_type: 'function_result',
        call_id: callId,
        name,
        is_error: false,
        result: { displayed: true, whisper_enabled: this.whisperEnabled },
      });
      return;
    }
    if (typeof this.onToolCall === 'function') {
      const handled = this.onToolCall({ name, args, callId });
      if (handled !== false) {
        this.sendEvent({
          event_type: 'function_result',
          call_id: callId,
          name,
          is_error: false,
          result: { displayed: true },
        });
        return;
      }
    }
    this.sendEvent({
      event_type: 'function_result',
      call_id: callId,
      name,
      is_error: true,
      result: { error: `Unsupported tool: ${name}` },
    });
  }

  async handleServerReconnection() {
    if (this.closed || this.reconnecting) return;
    this.reconnecting = true;
    this.onStatus('reconnecting');

    this.sendEvent({ event_type: 'interaction.disconnect' });
    this.teardownPeerOnly();

    try {
      const expiresAtMs = Date.parse(this.sessionInfo?.expiresAt || '');
      const needsRefresh =
        Number.isFinite(expiresAtMs) && expiresAtMs - Date.now() < 120_000;
      if (needsRefresh && typeof this.refreshToken === 'function') {
        const refreshed = await this.refreshToken(this.sessionInfo.interactionId);
        if (refreshed?.authToken) {
          this.sessionInfo = { ...this.sessionInfo, ...refreshed };
        }
      }
      await this.openPeerConnection();
    } catch (err) {
      this.reconnecting = false;
      this.onError(err?.message || 'Reconnection failed. Tap Start to resume.');
      this.onStatus('error');
    }
  }

  sendTextPrompt(content) {
    if (!content) return false;
    return this.sendEvent({ event_type: 'input', content: String(content) });
  }

  triggerDecodeNow() {
    const sent = this.sendTextPrompt(DECODE_NOW_PROMPT);
    if (sent) this.onStatus('decoding');
    return sent;
  }

  sendVideoFrame(jpegBase64) {
    if (!jpegBase64) return false;
    return this.sendEvent({
      event_type: 'input.video.append',
      mime_type: 'image/jpeg',
      data: jpegBase64,
    });
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.mediaStream) {
      for (const track of this.mediaStream.getAudioTracks()) {
        track.enabled = !this.muted;
      }
    }
  }

  setWhisperEnabled(enabled) {
    this.whisperEnabled = Boolean(enabled);
    this.syncAudioOutput();
  }

  syncAudioOutput() {
    if (!this.audioEl) return;
    this.audioEl.muted = !this.whisperEnabled;
    this.audioEl.volume = this.whisperEnabled ? 0.65 : 0;
  }

  teardownPeerOnly() {
    if (this.dc) {
      this.dc.onmessage = null;
      this.dc.onclose = null;
      this.dc.onerror = null;
      try {
        this.dc.close();
      } catch {
        // Ignore close errors during teardown.
      }
      this.dc = null;
    }
    if (this.pc) {
      this.pc.ontrack = null;
      this.pc.onconnectionstatechange = null;
      try {
        this.pc.close();
      } catch {
        // Ignore close errors during teardown.
      }
      this.pc = null;
    }
  }

  async stop() {
    if (this.closed) return;
    this.closed = true;
    this.sendEvent({ event_type: 'interaction.complete' });
    this.teardownPeerOnly();

    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.srcObject = null;
      this.audioEl = null;
    }
    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        track.stop();
      }
      this.mediaStream = null;
    }
    this.onStatus('idle');
  }
}
