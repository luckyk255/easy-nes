export class Envelope {
    startFlag = false;
    loopFlag = false;
    constantFlag = false;
    volume = 0;
    divider = 0;
    decayLevel = 0;
    write(value) {
        this.constantFlag = (value & 0x10) !== 0;
        this.loopFlag = (value & 0x20) !== 0;
        this.volume = value & 0x0F;
    }
    restart() {
        this.startFlag = true;
    }
    clock() {
        if (this.startFlag) {
            this.startFlag = false;
            this.decayLevel = 15;
            this.divider = this.volume;
        }
        else {
            if (this.divider === 0) {
                this.divider = this.volume;
                if (this.decayLevel > 0) {
                    this.decayLevel--;
                }
                else if (this.loopFlag) {
                    this.decayLevel = 15;
                }
            }
            else {
                this.divider--;
            }
        }
    }
    output() {
        return this.constantFlag ? this.volume : this.decayLevel;
    }
}
