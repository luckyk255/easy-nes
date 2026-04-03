import { CPU } from './cpu.js';
import { PPU } from './ppu.js';
import { Bus } from './bus.js';
import { Controller } from './controller.js';
import { APU } from './apu/apu.js';
import { parseRom } from './cartridge.js';
import { createMapper } from './mapper.js';
export class NES {
    cpu;
    ppu;
    apu;
    bus;
    controller1;
    controller2;
    mapper;
    totalCycles = 0;
    constructor(romBuffer) {
        const cart = parseRom(romBuffer);
        this.mapper = createMapper(cart);
        this.ppu = new PPU();
        this.ppu.setMapper(this.mapper);
        this.apu = new APU();
        this.bus = new Bus();
        this.controller1 = new Controller();
        this.controller2 = new Controller();
        this.bus.connect(this.ppu, this.mapper, this.controller1, this.controller2, this.apu);
        this.cpu = new CPU(this.bus);
    }
    reset() {
        this.ppu.reset();
        this.apu.reset();
        this.cpu.reset();
        this.totalCycles = 0;
    }
    // Run one full frame (until PPU completes 262 scanlines)
    frame() {
        const startFrame = this.ppu.frame;
        while (this.ppu.frame === startFrame) {
            this.step();
        }
    }
    // Run one CPU instruction + corresponding PPU cycles
    step() {
        // Handle pending DMA
        if (this.bus.dmaPending) {
            this.bus.dmaPending = false;
            this.bus.executeDma();
            // DMA takes 513 or 514 cycles
            const dmaCycles = (this.totalCycles & 1) ? 514 : 513;
            for (let i = 0; i < dmaCycles * 3; i++) {
                this.ppu.tick();
                this.checkNmi();
            }
            this.apu.tick(dmaCycles);
            this.totalCycles += dmaCycles;
            return;
        }
        const cpuCycles = this.cpu.step();
        this.totalCycles += cpuCycles;
        // PPU runs at 3x CPU clock
        for (let i = 0; i < cpuCycles * 3; i++) {
            this.ppu.tick();
            this.checkNmi();
        }
        // APU runs at 1x CPU clock
        this.apu.tick(cpuCycles);
    }
    checkNmi() {
        if (this.ppu.triggerNmi) {
            this.ppu.triggerNmi = false;
            this.cpu.nmiPending = true;
        }
    }
}
