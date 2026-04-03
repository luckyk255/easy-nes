export const FrameEvent = {
    NONE: 0,
    QUARTER: 1,
    HALF_AND_QUARTER: 2,
};
const FOUR_STEP = [3729, 7457, 11186, 14915];
const FIVE_STEP = [3729, 7457, 11186, 14915, 18641];
const FOUR_STEP_EVENTS = [
    FrameEvent.QUARTER,
    FrameEvent.HALF_AND_QUARTER,
    FrameEvent.QUARTER,
    FrameEvent.HALF_AND_QUARTER,
];
const FIVE_STEP_EVENTS = [
    FrameEvent.QUARTER,
    FrameEvent.HALF_AND_QUARTER,
    FrameEvent.QUARTER,
    FrameEvent.NONE,
    FrameEvent.HALF_AND_QUARTER,
];
export class FrameCounter {
    mode = 0;
    cycleCounter = 0;
    stepIndex = 0;
    writeRegister(value) {
        this.mode = (value & 0x80) ? 1 : 0;
        this.cycleCounter = 0;
        this.stepIndex = 0;
        if (this.mode === 1) {
            return FrameEvent.HALF_AND_QUARTER;
        }
        return FrameEvent.NONE;
    }
    tick() {
        this.cycleCounter++;
        const steps = this.mode === 0 ? FOUR_STEP : FIVE_STEP;
        const events = this.mode === 0 ? FOUR_STEP_EVENTS : FIVE_STEP_EVENTS;
        if (this.stepIndex < steps.length && this.cycleCounter >= steps[this.stepIndex]) {
            const event = events[this.stepIndex];
            this.stepIndex++;
            if (this.stepIndex >= steps.length) {
                this.cycleCounter = 0;
                this.stepIndex = 0;
            }
            return event;
        }
        return FrameEvent.NONE;
    }
}
