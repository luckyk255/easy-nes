import { LengthCounter } from './length-counter.js';
import { Envelope } from './envelope.js';
const NOISE_PERIOD_TABLE = [
    4, 8, 16, 32, 64, 96, 128, 160, 202, 254, 380, 508, 762, 1016, 2034, 4068,
];
export class NoiseChannel {
    lengthCounter = new LengthCounter();
    envelope = new Envelope();
    shiftRegister = 1;
    modeFlag = false;
    timerPeriod = 0;
    timerValue = 0;
    writeRegister(reg, value) {
        switch (reg) {
            case 0: // $400C
                this.lengthCounter.setHalt((value & 0x20) !== 0);
                this.envelope.write(value);
                break;
            case 1: // $400D unused
                break;
            case 2: // $400E
                this.modeFlag = (value & 0x80) !== 0;
                this.timerPeriod = NOISE_PERIOD_TABLE[value & 0x0F];
                break;
            case 3: // $400F
                this.lengthCounter.load(value >> 3);
                this.envelope.restart();
                break;
        }
    }
    tickTimer() {
        if (this.timerValue === 0) {
            this.timerValue = this.timerPeriod;
            // LFSR feedback
            const bit = this.modeFlag ? 6 : 1;
            const feedback = (this.shiftRegister & 1) ^ ((this.shiftRegister >> bit) & 1);
            this.shiftRegister = (this.shiftRegister >> 1) | (feedback << 14);
        }
        else {
            this.timerValue--;
        }
    }
    tickEnvelope() {
        this.envelope.clock();
    }
    tickLengthCounter() {
        this.lengthCounter.tick();
    }
    output() {
        if (this.shiftRegister & 1)
            return 0;
        if (!this.lengthCounter.isActive())
            return 0;
        return this.envelope.output();
    }
}
