export const Button = {
    A: 0, B: 1, Select: 2, Start: 3, Up: 4, Down: 5, Left: 6, Right: 7,
};
export class Controller {
    buttons = 0;
    shiftReg = 0;
    strobe = false;
    press(button) {
        this.buttons |= (1 << button);
    }
    release(button) {
        this.buttons &= ~(1 << button);
    }
    write(value) {
        this.strobe = (value & 1) !== 0;
        if (this.strobe) {
            this.shiftReg = this.buttons;
        }
    }
    read() {
        if (this.strobe) {
            return this.buttons & 1;
        }
        const bit = this.shiftReg & 1;
        this.shiftReg >>= 1;
        return bit | 0x40;
    }
}
const KEY_MAP = {
    'KeyX': Button.A,
    'KeyK': Button.A,
    'KeyZ': Button.B,
    'KeyJ': Button.B,
    'ShiftRight': Button.Select,
    'ShiftLeft': Button.Select,
    'Enter': Button.Start,
    'ArrowUp': Button.Up,
    'KeyW': Button.Up,
    'ArrowDown': Button.Down,
    'KeyS': Button.Down,
    'ArrowLeft': Button.Left,
    'KeyA': Button.Left,
    'ArrowRight': Button.Right,
    'KeyD': Button.Right,
};
export function bindKeyboard(controller) {
    const onKeyDown = (e) => {
        const btn = KEY_MAP[e.code];
        if (btn !== undefined) {
            e.preventDefault();
            controller.press(btn);
        }
    };
    const onKeyUp = (e) => {
        const btn = KEY_MAP[e.code];
        if (btn !== undefined) {
            e.preventDefault();
            controller.release(btn);
        }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
}
