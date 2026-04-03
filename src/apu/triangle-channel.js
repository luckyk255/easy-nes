import { LengthCounter } from './length-counter.js';
const TRIANGLE_SEQUENCE = [
    15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1, 0,
    0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
];
export class TriangleChannel {
    lengthCounter = new LengthCounter();
    sequencePos = 0;
    timerPeriod = 0;
    timerValue = 0;
    // Linear counter
    linearCounter = 0;
    linearCounterReload = 0;
    linearReloadFlag = false;
    controlFlag = false;
    writeRegister(reg, value) {
        switch (reg) {
            case 0: // $4008
                this.controlFlag = (value & 0x80) !== 0;
                this.lengthCounter.setHalt(this.controlFlag);
                this.linearCounterReload = value & 0x7F;
                break;
            case 1: // $4009 unused
                break;
            case 2: // $400A
                this.timerPeriod = (this.timerPeriod & 0x700) | value;
                break;
            case 3: // $400B
                this.timerPeriod = (this.timerPeriod & 0xFF) | ((value & 7) << 8);
                this.lengthCounter.load(value >> 3);
                this.linearReloadFlag = true;
                break;
        }
    }
    tickTimer() {
        if (this.timerValue === 0) {
            this.timerValue = this.timerPeriod;
            if (this.linearCounter > 0 && this.lengthCounter.isActive()) {
                this.sequencePos = (this.sequencePos + 1) & 31;
            }
        }
        else {
            this.timerValue--;
        }
    }
    tickLinearCounter() {
        if (this.linearReloadFlag) {
            this.linearCounter = this.linearCounterReload;
        }
        else if (this.linearCounter > 0) {
            this.linearCounter--;
        }
        if (!this.controlFlag) {
            this.linearReloadFlag = false;
        }
    }
    tickLengthCounter() {
        this.lengthCounter.tick();
    }
    output() {
        if (!this.lengthCounter.isActive())
            return 0;
        if (this.linearCounter === 0)
            return 0;
        if (this.timerPeriod < 2)
            return 0; // ultrasonic, avoid pops
        return TRIANGLE_SEQUENCE[this.sequencePos];
    }
}
