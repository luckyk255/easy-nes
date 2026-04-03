const LENGTH_TABLE = [
    10, 254, 20, 2, 40, 4, 80, 6, 160, 8, 60, 10, 14, 12, 26, 14,
    12, 16, 24, 18, 48, 20, 96, 22, 192, 24, 72, 26, 16, 28, 32, 30,
];
export class LengthCounter {
    counter = 0;
    enabled = false;
    halt = false;
    setEnabled(on) {
        this.enabled = on;
        if (!on)
            this.counter = 0;
    }
    setHalt(halt) {
        this.halt = halt;
    }
    load(index) {
        if (this.enabled) {
            this.counter = LENGTH_TABLE[index & 0x1F];
        }
    }
    tick() {
        if (!this.halt && this.counter > 0) {
            this.counter--;
        }
    }
    isActive() {
        return this.counter > 0;
    }
}
