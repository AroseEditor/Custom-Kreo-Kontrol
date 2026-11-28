const { fft, hannWindow } = require('./fft');

const FFT_SIZE = 1024;

class AudioAnalyzer {
  constructor(sampleRate, numBands = 16) {
    this.sampleRate = sampleRate;
    this.numBands = numBands;
    this.ring = new Float64Array(FFT_SIZE);
    this.ringPos = 0;
    this.ringFilled = false;
    this.window = hannWindow(FFT_SIZE);
    this.bands = new Array(numBands).fill(0);
    this.peakBands = new Array(numBands).fill(0.0001);
    this.volume = 0;
    this.volumeAvg = 0.05;
    this.lastBeatAt = 0;
    this.beatJustFired = false;
    this.bandEdges = this._computeLogBandEdges();
  }

  _computeLogBandEdges() {
    const minHz = 40;
    const maxHz = Math.min(16000, this.sampleRate / 2);
    const edges = [];
    for (let i = 0; i <= this.numBands; i++) {
      const t = i / this.numBands;
      edges.push(minHz * Math.pow(maxHz / minHz, t));
    }
    return edges;
  }

  pushFloat32Interleaved(floatArray, channels) {
    const frames = floatArray.length / channels;
    for (let i = 0; i < frames; i++) {
      let sum = 0;
      for (let c = 0; c < channels; c++) sum += floatArray[i * channels + c];
      const mono = sum / channels;
      this.ring[this.ringPos] = mono;
      this.ringPos = (this.ringPos + 1) % FFT_SIZE;
      if (this.ringPos === 0) this.ringFilled = true;
    }
    this._analyze();
  }

  _analyze() {
    if (!this.ringFilled) return;
    const real = new Float64Array(FFT_SIZE);
    const imag = new Float64Array(FFT_SIZE);
    let sumSq = 0;
    for (let i = 0; i < FFT_SIZE; i++) {
      const idx = (this.ringPos + i) % FFT_SIZE;
      const s = this.ring[idx];
      sumSq += s * s;
      real[i] = s * this.window[i];
    }
    fft(real, imag);

    const mags = new Float64Array(FFT_SIZE / 2);
    for (let i = 0; i < FFT_SIZE / 2; i++) {
      mags[i] = Math.sqrt(real[i] * real[i] + imag[i] * imag[i]);
    }

    const rms = Math.sqrt(sumSq / FFT_SIZE);
    this.volume = this.volume * 0.6 + rms * 0.4;
    this.volumeAvg = this.volumeAvg * 0.97 + this.volume * 0.03;

    const SILENCE_RMS = 0.003;
    const MIN_BAND_MAG = 0.02;
    const silent = this.volume < SILENCE_RMS;

    const binHz = this.sampleRate / FFT_SIZE;
    for (let b = 0; b < this.numBands; b++) {
      const loBin = Math.max(1, Math.floor(this.bandEdges[b] / binHz));
      const hiBin = Math.max(loBin + 1, Math.floor(this.bandEdges[b + 1] / binHz));
      let sum = 0;
      let count = 0;
      for (let i = loBin; i < hiBin && i < mags.length; i++) {
        sum += mags[i];
        count++;
      }
      const raw = count > 0 ? sum / count : 0;

      if (silent || raw < MIN_BAND_MAG) {
        this.bands[b] = this.bands[b] * 0.8;
        this.peakBands[b] = Math.max(this.peakBands[b] * 0.99, MIN_BAND_MAG);
        continue;
      }

      this.peakBands[b] = Math.max(raw, this.peakBands[b] * 0.985);
      const norm = Math.min(1, raw / this.peakBands[b]);
      this.bands[b] = this.bands[b] * 0.55 + norm * 0.45;
    }

    const now = Date.now();
    this.beatJustFired = false;
    if (this.volume > this.volumeAvg * 1.6 && this.volume > 0.02 && now - this.lastBeatAt > 180) {
      this.lastBeatAt = now;
      this.beatJustFired = true;
    }
  }

  consumeBeat() {
    const fired = this.beatJustFired;
    this.beatJustFired = false;
    return fired;
  }
}

module.exports = { AudioAnalyzer, FFT_SIZE };
