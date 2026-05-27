// G.711 µ-law ↔ PCM16 conversion (public-domain LUT approach).
//
// PBX sends/expects 8 kHz mono µ-law (PCMU) per RFC 3551 §4.5.14.
// Gemini Live API wants PCM16 mono at 16 kHz (or 24 kHz output).

const BIAS = 0x84
const CLIP = 32635

/** PCM16 sample → µ-law byte */
function pcm16ToMulaw(sample) {
  let sign = (sample >> 8) & 0x80
  if (sign) sample = -sample
  if (sample > CLIP) sample = CLIP
  sample += BIAS
  let exponent = 7
  for (let exp_lut = 0x4000; (sample & exp_lut) === 0 && exponent > 0; exp_lut >>= 1) exponent--
  const mantissa = (sample >> (exponent + 3)) & 0x0f
  return ~(sign | (exponent << 4) | mantissa) & 0xff
}

/** µ-law byte → PCM16 sample */
function mulawToPcm16(ulaw) {
  ulaw = ~ulaw
  const sign = ulaw & 0x80
  const exponent = (ulaw >> 4) & 0x07
  const mantissa = ulaw & 0x0f
  let sample = ((mantissa << 3) + BIAS) << exponent
  sample -= BIAS
  return sign ? -sample : sample
}

// Pre-computed lookup tables (faster than per-sample compute)
const MULAW_TO_PCM16 = new Int16Array(256)
for (let i = 0; i < 256; i++) MULAW_TO_PCM16[i] = mulawToPcm16(i)

const PCM16_TO_MULAW = new Uint8Array(65536)
for (let i = 0; i < 65536; i++) PCM16_TO_MULAW[i] = pcm16ToMulaw(i - 32768)

/** Buffer of µ-law bytes → Int16Array of PCM16 samples (same length). */
function decodeMulaw(buf) {
  const out = new Int16Array(buf.length)
  for (let i = 0; i < buf.length; i++) out[i] = MULAW_TO_PCM16[buf[i]]
  return out
}

/** Int16Array of PCM16 → Buffer of µ-law bytes (same length). */
function encodeMulaw(pcm) {
  const out = Buffer.alloc(pcm.length)
  for (let i = 0; i < pcm.length; i++) out[i] = PCM16_TO_MULAW[(pcm[i] + 32768) & 0xffff]
  return out
}

/** Resample PCM16 by integer factor (e.g. 8 kHz → 16 kHz with factor 2). */
function resamplePcm16(pcm, srcRate, dstRate) {
  if (srcRate === dstRate) return pcm
  const ratio = dstRate / srcRate
  const outLen = Math.floor(pcm.length * ratio)
  const out = new Int16Array(outLen)
  for (let i = 0; i < outLen; i++) {
    const srcIdx = i / ratio
    const i0 = Math.floor(srcIdx)
    const i1 = Math.min(i0 + 1, pcm.length - 1)
    const frac = srcIdx - i0
    out[i] = pcm[i0] * (1 - frac) + pcm[i1] * frac
  }
  return out
}

module.exports = { decodeMulaw, encodeMulaw, resamplePcm16 }
