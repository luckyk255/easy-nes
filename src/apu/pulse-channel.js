import { LengthCounter } from './length-counter.js';
import { Envelope } from './envelope.js';
const DUTY_TABLE = [
    [0, 1, 0, 0, 0, 0, 0, 0],
    [0, 1, 1, 0, 0, 0, 0, 0],
    [0, 1, 1, 1, 1, 0, 0, 0],
    [1, 0, 0, 1, 1, 1, 1, 1],
];
export class PulseChannel {
    lengthCounter = new LengthCounter();
    envelope = new Envelope();
    channelIndex; // 0 = pulse1, 1 = pulse2
    dutyMode = 0;
    dutyPos = 0;
    timerPeriod = 0;
    timerValue = 0;
    // Sweep unit
    sweepEnabled = false;
    sweepPeriod = 0;
    sweepNegate = false;
    sweepShift = 0;
    sweepReload = false;
    sweepDivider = 0;
    constructor(channelIndex) {
        this.channelIndex = channelIndex;
    }
    writeRegister(reg, value) {
        switch (reg) {
            case 0: // $4000/$4004
                this.dutyMode = (value >> 6) & 3;
                this.lengthCounter.setHalt((value & 0x20) !== 0);
                this.envelope.write(value);
                break;
            case 1: // $4001/$4005
                this.sweepEnabled = (value & 0x80) !== 0;
                this.sweepPeriod = (value >> 4) & 7;
                this.sweepNegate = (value & 0x08) !== 0;
                this.sweepShift = value & 7;
                this.sweepReload = true;
                break;
            case 2: // $4002/$4006
                this.timerPeriod = (this.timerPeriod & 0x700) | value;
                break;
            case 3: // $4003/$4007
                this.timerPeriod = (this.timerPeriod & 0xFF) | ((value & 7) << 8);
                this.lengthCounter.load(value >> 3);
                this.dutyPos = 0;
                this.envelope.restart();
                break;
        }
    }
    tickTimer() {
        if (this.timerValue === 0) {
            this.timerValue = this.timerPeriod;
            this.dutyPos = (this.dutyPos + 1) & 7;
        }
        else {
            this.timerValue--;
        }
    }
    tickSweep() {
        const target = this.sweepTargetPeriod();
        if (this.sweepDivider === 0 && this.sweepEnabled && !this.isSweepMuting()) {
            this.timerPeriod = target;
        }
        if (this.sweepDivider === 0 || this.sweepReload) {
            this.sweepDivider = this.sweepPeriod;
            this.sweepReload = false;
        }
        else {
            this.sweepDivider--;
        }
    }
    tickEnvelope() {
        this.envelope.clock();
    }
    tickLengthCounter() {
        this.lengthCounter.tick();
    }
    output() {
        if (!this.lengthCounter.isActive())
            return 0;
        if (DUTY_TABLE[this.dutyMode][this.dutyPos] === 0)
            return 0;
        if (this.isSweepMuting())
            return 0;
        return this.envelope.output();
    }
    sweepTargetPeriod() {
        const shift = this.timerPeriod >> this.sweepShift;
        if (this.sweepNegate) {
            // Pulse 1: one's complement (subtract shift+1)
            // Pulse 2: two's complement (subtract shift)
            return this.timerPeriod - shift - (this.channelIndex === 0 ? 1 : 0);
        }
        return this.timerPeriod + shift;
    }
    isSweepMuting() {
        return this.timerPeriod < 8 || this.sweepTargetPeriod() > 0x7FF;
    }
}
