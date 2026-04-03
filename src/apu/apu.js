import { PulseChannel } from './pulse-channel.js';
import { TriangleChannel } from './triangle-channel.js';
import { NoiseChannel } from './noise-channel.js';
import { FrameCounter, FrameEvent } from './frame-counter.js';
const CPU_CLOCK_HZ = 1789773;
const SAMPLE_RATE = 44100;
const BUFFER_SIZE = 4096;
export class APU {
    pulse1 = new PulseChannel(0);
    pulse2 = new PulseChannel(1);
    triangle = new TriangleChannel();
    noise = new NoiseChannel();
    frameCounter = new FrameCounter();
    oddCycle = false;
    sampleBuffer = new Float32Array(BUFFER_SIZE);
    writePos = 0;
    readPos = 0;
    sampleAccumulator = 0;
    cyclesPerSample = CPU_CLOCK_HZ / SAMPLE_RATE;
    prevSampleIn = 0;
    prevFilterOut1 = 0;
    prevFilterOut2 = 0;
    reset() {
        this.writePos = 0;
        this.readPos = 0;
        this.sampleAccumulator = 0;
        this.oddCycle = false;
        this.prevSampleIn = 0;
        this.prevFilterOut1 = 0;
        this.prevFilterOut2 = 0;
    }
    writeRegister(addr, value) {
        switch (addr) {
            case 0x4000:
            case 0x4001:
            case 0x4002:
            case 0x4003:
                this.pulse1.writeRegister(addr & 3, value);
                break;
            case 0x4004:
            case 0x4005:
            case 0x4006:
            case 0x4007:
                this.pulse2.writeRegister(addr & 3, value);
                break;
            case 0x4008:
            case 0x4009:
            case 0x400A:
            case 0x400B:
                this.triangle.writeRegister(addr & 3, value);
                break;
            case 0x400C:
            case 0x400D:
            case 0x400E:
            case 0x400F:
                this.noise.writeRegister(addr & 3, value);
                break;
            case 0x4015:
                this.pulse1.lengthCounter.setEnabled((value & 1) !== 0);
                this.pulse2.lengthCounter.setEnabled((value & 2) !== 0);
                this.triangle.lengthCounter.setEnabled((value & 4) !== 0);
                this.noise.lengthCounter.setEnabled((value & 8) !== 0);
                break;
            case 0x4017: {
                const event = this.frameCounter.writeRegister(value);
                if (event !== FrameEvent.NONE) {
                    this.clockFrameEvent(event);
                }
                break;
            }
        }
    }
    readRegister(addr) {
        if (addr === 0x4015) {
            let status = 0;
            if (this.pulse1.lengthCounter.isActive())
                status |= 1;
            if (this.pulse2.lengthCounter.isActive())
                status |= 2;
            if (this.triangle.lengthCounter.isActive())
                status |= 4;
            if (this.noise.lengthCounter.isActive())
                status |= 8;
            return status;
        }
        return 0;
    }
    tick(cpuCycles) {
        for (let i = 0; i < cpuCycles; i++) {
            const event = this.frameCounter.tick();
            if (event !== FrameEvent.NONE) {
                this.clockFrameEvent(event);
            }
            this.triangle.tickTimer();
            this.oddCycle = !this.oddCycle;
            if (this.oddCycle) {
                this.pulse1.tickTimer();
                this.pulse2.tickTimer();
                this.noise.tickTimer();
            }
            this.sampleAccumulator++;
            if (this.sampleAccumulator >= this.cyclesPerSample) {
                this.sampleAccumulator -= this.cyclesPerSample;
                this.pushSample();
            }
        }
    }
    getSamples(out) {
        for (let i = 0; i < out.length; i++) {
            if (this.readPos !== this.writePos) {
                out[i] = this.sampleBuffer[this.readPos];
                this.readPos = (this.readPos + 1) & (BUFFER_SIZE - 1);
            }
            else {
                out[i] = 0;
            }
        }
    }
    clockFrameEvent(event) {
        this.pulse1.tickEnvelope();
        this.pulse2.tickEnvelope();
        this.triangle.tickLinearCounter();
        this.noise.tickEnvelope();
        if (event === FrameEvent.HALF_AND_QUARTER) {
            this.pulse1.tickLengthCounter();
            this.pulse2.tickLengthCounter();
            this.triangle.tickLengthCounter();
            this.noise.tickLengthCounter();
            this.pulse1.tickSweep();
            this.pulse2.tickSweep();
        }
    }
    pushSample() {
        const p1 = this.pulse1.output();
        const p2 = this.pulse2.output();
        const tri = this.triangle.output();
        const noi = this.noise.output();
        let pulseOut = 0;
        if (p1 + p2 > 0) {
            pulseOut = 95.88 / (8128.0 / (p1 + p2) + 100.0);
        }
        let tndOut = 0;
        const tndSum = tri / 8227.0 + noi / 12241.0;
        if (tndSum > 0) {
            tndOut = 159.79 / (1.0 / tndSum + 100.0);
        }
        let sample = pulseOut + tndOut;
        const prevFilter1Out = this.prevFilterOut1;
        const filtered1 = sample - this.prevSampleIn + 0.999835 * prevFilter1Out;
        this.prevSampleIn = sample;
        this.prevFilterOut1 = filtered1;
        const filtered2 = filtered1 - prevFilter1Out + 0.996039 * this.prevFilterOut2;
        this.prevFilterOut2 = filtered2;
        sample = filtered2;
        const next = (this.writePos + 1) & (BUFFER_SIZE - 1);
        if (next !== this.readPos) {
            this.sampleBuffer[this.writePos] = sample;
            this.writePos = next;
        }
    }
}
