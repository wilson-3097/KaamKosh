// Runs inside the AudioWorklet thread: hands the microphone's samples to liveText.js in blocks.
// It is a real file (loaded with addModule) because the page's CSP allows scripts from 'self' only.
class PcmTap extends AudioWorkletProcessor {
  constructor() {
    super();
    this.block = new Float32Array(1024);
    this.filled = 0;
  }

  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    for (let i = 0; i < channel.length; i += 1) {
      this.block[this.filled] = channel[i];
      this.filled += 1;
      if (this.filled === this.block.length) {
        const copy = this.block.slice();
        this.port.postMessage(copy, [copy.buffer]);
        this.filled = 0;
      }
    }
    return true;
  }
}

registerProcessor("kk-pcm-tap", PcmTap);
