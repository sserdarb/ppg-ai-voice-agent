// Gemini Live API client — bidirectional audio streaming over WebSocket.
//
// Gemini Live expects:
//  - Input:  PCM16, 16 kHz mono, base64-encoded chunks
//  - Output: PCM16, 24 kHz mono, base64-encoded chunks
//
// Docs: https://ai.google.dev/gemini-api/docs/multimodal-live

const { GoogleGenAI, Modality } = require('@google/genai')

class GeminiVoiceSession {
  constructor({ apiKey, model = 'gemini-2.0-flash-exp', systemPrompt, onAudio, onText, onClose }) {
    this.client = new GoogleGenAI({ apiKey })
    this.model = model
    this.systemPrompt = systemPrompt
    this.onAudio = onAudio || (() => {})
    this.onText = onText || (() => {})
    this.onClose = onClose || (() => {})
    this.session = null
  }

  async open() {
    this.session = await this.client.live.connect({
      model: this.model,
      config: {
        responseModalities: [Modality.AUDIO],
        systemInstruction: this.systemPrompt
          ? { parts: [{ text: this.systemPrompt }] }
          : undefined,
        speechConfig: {
          // Turkish; voice choices: Aoede, Charon, Fenrir, Kore, Puck
          voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Aoede' } },
          languageCode: 'tr-TR',
        },
      },
      callbacks: {
        onmessage: (msg) => this._onMessage(msg),
        onerror:   (e) => console.error('[gemini] err:', e),
        onclose:   () => this.onClose(),
      },
    })
  }

  _onMessage(msg) {
    if (msg.serverContent?.modelTurn?.parts) {
      for (const part of msg.serverContent.modelTurn.parts) {
        if (part.inlineData?.data && part.inlineData.mimeType?.startsWith('audio/')) {
          const pcm = Buffer.from(part.inlineData.data, 'base64')
          this.onAudio(pcm)
        }
        if (part.text) this.onText(part.text)
      }
    }
  }

  /** Send 16 kHz PCM16 audio chunk to Gemini. */
  sendAudio(pcm16Buf) {
    if (!this.session) return
    this.session.sendRealtimeInput({
      media: { mimeType: 'audio/pcm;rate=16000', data: pcm16Buf.toString('base64') },
    })
  }

  close() {
    try { this.session?.close() } catch {}
  }
}

module.exports = { GeminiVoiceSession }
