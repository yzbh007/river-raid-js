// Atari 2600 TIA Dual-Channel Audio Synthesizer
// Synthesizes sound directly from TIA registers (AUDC0/1, AUDF0/1, AUDV0/1)
// at the NTSC TIA base audio clock (~31,400 Hz).

const TIA_AUDIO_CLOCK = 31400; // NTSC horizontal scan rate / 2 (~15700 * 2)

// Precompute 9-bit polynomial LFSR table (511 steps) for AUDC = 0x08 white noise
const POLY9_TABLE = new Uint8Array(511);
{
  let lfsr = 0x1FF;
  for (let i = 0; i < 511; i++) {
    POLY9_TABLE[i] = lfsr & 1;
    const bit = ((lfsr >>> 0) ^ (lfsr >>> 4)) & 1;
    lfsr = (lfsr >>> 1) | (bit << 8);
  }
}

// 6-step pure tone pattern for AUDC = 0x0C (div-6: 3 high, 3 low)
const DIV6_TABLE = new Uint8Array([1, 1, 1, 0, 0, 0]);

export class TiaChannelState {
  constructor() {
    this.audc = 0;
    this.audf = 0;
    this.audv = 0;
    this.phaseAcc = 0;
    this.poly9Idx = 0;
    this.div2State = 0;
    this.div6Idx = 0;
    this.outputBit = 0;
  }

  setRegisters(audc, audf, audv) {
    this.audc = audc & 0x0F;
    this.audf = audf & 0x1F;
    this.audv = audv & 0x0F;
  }

  stepTick() {
    const c = this.audc;
    if (c === 0x00 || c === 0x0B || this.audv === 0) {
      this.outputBit = 0;
      return;
    }
    if (c === 0x04 || c === 0x05) {
      // Pure tone: divide by 2
      this.div2State ^= 1;
      this.outputBit = this.div2State;
    } else if (c === 0x0C || c === 0x0D) {
      // Pure lower tone: divide by 6
      this.div6Idx = (this.div6Idx + 1) % 6;
      this.outputBit = DIV6_TABLE[this.div6Idx];
    } else {
      // AUDC = 0x08 (9-bit white noise) and fallback noise modes
      this.poly9Idx = (this.poly9Idx + 1) % 511;
      this.outputBit = POLY9_TABLE[this.poly9Idx];
    }
  }

  sample(sampleRate) {
    if (this.audv === 0 || this.audc === 0) {
      return 0;
    }
    const freqHz = TIA_AUDIO_CLOCK / (this.audf + 1);
    this.phaseAcc += freqHz / sampleRate;
    while (this.phaseAcc >= 1.0) {
      this.phaseAcc -= 1.0;
      this.stepTick();
    }
    const amp = (this.audv / 15) * 0.22;
    return this.outputBit ? amp : -amp;
  }
}

export class TiaAudioSynth {
  constructor() {
    this.ch0 = new TiaChannelState();
    this.ch1 = new TiaChannelState();
    this.muted = false;
    this.audioCtx = null;
    this.scriptNode = null;
    this.lpFilter = null;
  }

  /**
   * Update both TIA channels from game.tia registers
   */
  updateFromTia(tia) {
    this.ch0.setRegisters(tia.audc0, tia.audf0, tia.audv0);
    this.ch1.setRegisters(tia.audc1, tia.audf1, tia.audv1);
  }

  /**
   * Fill a Float32Array buffer with synthesized mono audio samples (usable in browser or Node tests)
   */
  synthesizeSamples(outBuffer, sampleRate = 44100) {
    if (this.muted) {
      outBuffer.fill(0);
      return outBuffer;
    }
    for (let i = 0; i < outBuffer.length; i++) {
      outBuffer[i] = this.ch0.sample(sampleRate) + this.ch1.sample(sampleRate);
    }
    return outBuffer;
  }

  /**
   * Initialize or resume Web Audio API context on user interaction
   */
  ensureStarted() {
    if (typeof window === 'undefined') return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    if (!this.audioCtx) {
      this.audioCtx = new AudioContextClass();
      const bufferSize = 1024;
      this.scriptNode = this.audioCtx.createScriptProcessor(bufferSize, 0, 1);
      this.scriptNode.onaudioprocess = (event) => {
        const output = event.outputBuffer.getChannelData(0);
        this.synthesizeSamples(output, this.audioCtx.sampleRate);
      };

      // Gentle low-pass filter at 6 kHz to emulate CRT television speaker roll-off
      this.lpFilter = this.audioCtx.createBiquadFilter();
      this.lpFilter.type = 'lowpass';
      this.lpFilter.frequency.value = 6000;

      this.scriptNode.connect(this.lpFilter);
      this.lpFilter.connect(this.audioCtx.destination);
    }

    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  toggleMuted() {
    this.muted = !this.muted;
    return this.muted;
  }
}
