const BUFFER_SIZE = 2048;
export class AudioOutput {
    ctx = null;
    scriptNode = null;
    gainNode = null;
    apu = null;
    muted = false;
    connectAPU(apu) {
        this.apu = apu;
    }
    async init() {
        try {
            this.ctx = new AudioContext({ sampleRate: 44100 });
        }
        catch {
            console.error('Web Audio API not available');
            return;
        }
        this.gainNode = this.ctx.createGain();
        this.gainNode.connect(this.ctx.destination);
        this.scriptNode = this.ctx.createScriptProcessor(BUFFER_SIZE, 0, 1);
        this.scriptNode.onaudioprocess = (e) => {
            const output = e.outputBuffer.getChannelData(0);
            if (this.apu) {
                this.apu.getSamples(output);
            }
            else {
                output.fill(0);
            }
        };
        this.scriptNode.connect(this.gainNode);
    }
    async resume() {
        if (this.ctx && this.ctx.state === 'suspended') {
            await this.ctx.resume();
        }
    }
    setMuted(muted) {
        this.muted = muted;
        if (this.gainNode) {
            this.gainNode.gain.value = muted ? 0 : 1;
        }
    }
    toggleMute() {
        this.setMuted(!this.muted);
        return this.muted;
    }
}
