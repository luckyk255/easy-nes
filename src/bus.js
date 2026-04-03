export class Bus {
    ram = new Uint8Array(2048);
    ppu;
    mapper;
    controller1;
    controller2;
    apu;
    dmaPending = false;
    dmaPage = 0;
    connect(ppu, mapper, ctrl1, ctrl2, apu) {
        this.ppu = ppu;
        this.mapper = mapper;
        this.controller1 = ctrl1;
        this.controller2 = ctrl2;
        this.apu = apu;
    }
    read(addr) {
        addr &= 0xFFFF;
        if (addr < 0x2000) {
            return this.ram[addr & 0x07FF];
        }
        else if (addr < 0x4000) {
            return this.ppu.readRegister(addr);
        }
        else if (addr === 0x4015) {
            return this.apu.readRegister(addr);
        }
        else if (addr === 0x4016) {
            return this.controller1.read();
        }
        else if (addr === 0x4017) {
            return this.controller2.read();
        }
        else if (addr < 0x4020) {
            return 0;
        }
        else {
            return this.mapper.cpuRead(addr);
        }
    }
    write(addr, value) {
        addr &= 0xFFFF;
        value &= 0xFF;
        if (addr < 0x2000) {
            this.ram[addr & 0x07FF] = value;
        }
        else if (addr < 0x4000) {
            this.ppu.writeRegister(addr, value);
        }
        else if (addr === 0x4014) {
            this.dmaPage = value;
            this.dmaPending = true;
        }
        else if (addr === 0x4016) {
            this.controller1.write(value);
            this.controller2.write(value);
        }
        else if (addr <= 0x4013 || addr === 0x4015 || addr === 0x4017) {
            this.apu.writeRegister(addr, value);
        }
        else if (addr < 0x4020) {
        }
        else {
            this.mapper.cpuWrite(addr, value);
        }
    }
    executeDma() {
        const baseAddr = this.dmaPage << 8;
        const data = new Uint8Array(256);
        for (let i = 0; i < 256; i++) {
            data[i] = this.read(baseAddr + i);
        }
        this.ppu.writeOamDma(data, 0);
    }
}
