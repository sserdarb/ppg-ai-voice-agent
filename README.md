# ppg-ai-voice-agent

AI voice agent that registers as a SIP extension on the PBX (via
`ppg-sip-gateway`) and answers calls transferred to it.

```
PSTN caller ──▶ PBX ──▶ ppg-sip-gateway ──▶ ppg-ai-voice-agent
                                                    │
                                          ┌─────────┼─────────┐
                                       RTP in    Gemini    RTP out
                                       (G.711)    Live      (G.711)
                                                  WS
```

## Status: SKELETON

This is the project scaffold. The pieces needed to make it production-ready:

| Phase | Component | Status |
|-------|-----------|--------|
| 1 | SIP UA registration on extension 7000 | 🟡 Wired, untested |
| 2 | Accept incoming INVITE | 🔴 TODO |
| 3 | RTP packet receive/send (raw UDP) | 🔴 TODO |
| 4 | G.711 µ-law encode/decode | 🔴 TODO |
| 5 | Gemini Live API bidirectional audio | 🔴 TODO |
| 6 | DTMF detection (RFC 2833) | 🔴 TODO |
| 7 | Call termination handling | 🔴 TODO |
| 8 | Multi-call concurrency | 🔴 TODO |

Estimated effort to make it production-ready: **1–2 weeks**.

## Config (env)

```
SIP_WS_URL=wss://sip-gw.innovmar.cloud/ws
SIP_DOMAIN=90.158.44.140
SIP_USER=7000             # AI extension
SIP_PASSWORD=...
GEMINI_API_KEY=...
GEMINI_MODEL=gemini-2.0-flash-exp   # supports Live API
SYSTEM_PROMPT="Sen Belconti Resort'un AI konsiyerisin..."
```

## Architecture decisions

- **Gemini Live API** (not separate STT+LLM+TTS) — single bidirectional
  audio stream, lowest latency, native Turkish support.
- **Raw RTP** in Node.js — JsSIP gives us session control but we handle
  media ourselves. No external library; the audio path stays in our process
  so we can stream directly to Gemini.
- **G.711 µ-law** chosen because Sippy/Tescom default to it and it's
  trivially convertible to/from PCM16 (Gemini's required format).
- Codec transcoding happens in-process — fast on modern CPUs for the
  small concurrent call volumes a single hotel needs.

## Next sprint TODOs

1. **`src/sip.js`** — JsSIP UA wrapper, REGISTER, INVITE accept handler
2. **`src/rtp.js`** — UDP socket binding, RTP packet framing
3. **`src/g711.js`** — µ-law ↔ PCM16 LUT (already public-domain)
4. **`src/gemini.js`** — `@google/genai` Live client, audio in/out streams
5. **`src/index.js`** — wire everything together
6. Coolify deployment + env var setup
7. Real-call test plan
