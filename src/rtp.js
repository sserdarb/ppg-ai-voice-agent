// Minimal RTP packet handler. Just enough to receive/send PCMU at 8 kHz.
// RFC 3550 §5.1 — fixed 12-byte header.

const dgram = require('dgram')
const crypto = require('crypto')

class RtpSession {
  constructor({ localPort = 0, remoteHost, remotePort, payloadType = 0 /* PCMU */, onAudio }) {
    this.remoteHost = remoteHost
    this.remotePort = remotePort
    this.payloadType = payloadType & 0x7f
    this.onAudio = onAudio
    this.ssrc = crypto.randomBytes(4).readUInt32BE(0)
    this.seq = Math.floor(Math.random() * 65535)
    this.ts = 0
    this.sock = dgram.createSocket('udp4')
    this.ready = new Promise((resolve) => this.sock.bind(localPort, () => resolve()))
    this.sock.on('message', (msg) => this._onPacket(msg))
  }

  get localPort() { return this.sock.address().port }

  _onPacket(buf) {
    if (buf.length < 12) return
    const version = (buf[0] >> 6) & 0x03
    if (version !== 2) return
    const cc = buf[0] & 0x0f
    const hasExt = !!(buf[0] & 0x10)
    const payloadOffset = 12 + cc * 4 + (hasExt ? 4 + buf.readUInt16BE(12 + cc * 4 + 2) * 4 : 0)
    if (payloadOffset >= buf.length) return
    const payloadType = buf[1] & 0x7f
    const seq = buf.readUInt16BE(2)
    const ts = buf.readUInt32BE(4)
    if (this.onAudio) {
      this.onAudio({ payloadType, seq, ts, payload: buf.slice(payloadOffset) })
    }
  }

  /** Send µ-law audio payload as an RTP packet. */
  send(payload) {
    const hdr = Buffer.alloc(12)
    hdr[0] = 0x80 // V=2
    hdr[1] = this.payloadType
    hdr.writeUInt16BE(this.seq, 2)
    hdr.writeUInt32BE(this.ts, 4)
    hdr.writeUInt32BE(this.ssrc, 8)
    this.seq = (this.seq + 1) & 0xffff
    this.ts = (this.ts + payload.length) >>> 0  // PCMU: 1 sample = 1 byte at 8 kHz
    const pkt = Buffer.concat([hdr, payload])
    this.sock.send(pkt, this.remotePort, this.remoteHost, (err) => {
      if (err) console.error('[rtp] send err:', err.message)
    })
  }

  close() {
    try { this.sock.close() } catch {}
  }
}

module.exports = { RtpSession }
