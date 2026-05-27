// ppg-ai-voice-agent — entrypoint
//
// Registers as SIP extension on the PBX (via ppg-sip-gateway), accepts
// incoming INVITEs, bridges RTP audio with Gemini Live.
//
// Status: skeleton. SIP REGISTER works; INVITE acceptance and audio
// bridging are wired but unproven — needs an end-to-end test pass.

const WebSocket = require('ws')
global.WebSocket = WebSocket  // JsSIP looks for global WebSocket

const JsSIP = require('jssip')
const { RtpSession } = require('./rtp')
const { GeminiVoiceSession } = require('./gemini')
const { decodeMulaw, encodeMulaw, resamplePcm16 } = require('./g711')

// ── Config ──────────────────────────────────────────────────────────────────
const SIP_WS_URL    = process.env.SIP_WS_URL    || 'wss://sip-gw.innovmar.cloud/ws'
const SIP_DOMAIN    = process.env.SIP_DOMAIN    || '90.158.44.140'
const SIP_USER      = process.env.SIP_USER      || '7000'
const SIP_PASSWORD  = process.env.SIP_PASSWORD  || ''
const GEMINI_KEY    = process.env.GEMINI_API_KEY || ''
const GEMINI_MODEL  = process.env.GEMINI_MODEL  || 'gemini-2.0-flash-exp'
const SYSTEM_PROMPT = process.env.SYSTEM_PROMPT
  || 'Sen Belconti Resort\'un AI konsiyerisin. Konukları nazikçe karşıla, sorularını yanıtla, rezervasyon detaylarına yardımcı ol. Türkçe konuş, kısa ve doğal cevaplar ver.'

if (!SIP_PASSWORD || !GEMINI_KEY) {
  console.error('SIP_PASSWORD and GEMINI_API_KEY are required')
  process.exit(1)
}

// ── JsSIP UA setup ──────────────────────────────────────────────────────────
const socket = new JsSIP.WebSocketInterface(SIP_WS_URL)
const ua = new JsSIP.UA({
  sockets: [socket],
  uri: `sip:${SIP_USER}@${SIP_DOMAIN}`,
  password: SIP_PASSWORD,
  display_name: 'PPG AI Agent',
  register: true,
  user_agent: 'ppg-ai-voice-agent/0.1',
})

ua.on('registered',          () => console.log('[sip] registered as', SIP_USER))
ua.on('unregistered',        () => console.log('[sip] unregistered'))
ua.on('registrationFailed',  (e) => console.error('[sip] register failed:', e.cause))

// ── Per-call session ────────────────────────────────────────────────────────
ua.on('newRTCSession', ({ session }) => {
  if (session.direction !== 'incoming') return
  console.log('[sip] incoming call from', session.remote_identity?.uri?.toString())

  // TODO: Full RTP+Gemini bridging requires:
  //  1. Parse SDP from session.request.body to find remote RTP ip:port + payload type
  //  2. Build local SDP with our RTP port, accept the call
  //  3. Open RtpSession bound to local port, remote = parsed addr
  //  4. Open GeminiVoiceSession
  //  5. RTP onAudio → decodeMulaw → resample 8k→16k → gemini.sendAudio
  //  6. gemini.onAudio (24k PCM16) → resample 24k→8k → encodeMulaw → rtp.send
  //  7. Frame audio into ~20 ms chunks (160 µ-law bytes) for outgoing RTP
  //
  // JsSIP doesn't expose RTP — we'd need to NOT use its WebRTC machinery and
  // instead drive the media path manually. The cleanest path is to reject
  // JsSIP's auto-media and synthesise the answer SDP ourselves.

  console.warn('[sip] call answering not yet implemented — rejecting with 486 Busy')
  try { session.terminate({ status_code: 486, reason_phrase: 'Busy Here' }) } catch {}
})

ua.start()
console.log(`[boot] Connecting to ${SIP_WS_URL} as sip:${SIP_USER}@${SIP_DOMAIN}`)

process.on('SIGTERM', () => { try { ua.stop() } catch {} ; process.exit(0) })
process.on('SIGINT',  () => { try { ua.stop() } catch {} ; process.exit(0) })
