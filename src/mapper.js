export function createMapper(cart) {
    switch (cart.mapperId) {
        case 0: return new Mapper0(cart);
        default: throw new Error(`Unsupported mapper: ${cart.mapperId}`);
    }
}
class Mapper0 {
    mirror;
    prgRom;
    chrRom;
    prgMask;
    constructor(cart) {
        this.mirror = cart.mirror;
        this.prgRom = cart.prgRom;
        this.chrRom = cart.chrRom;
        // 16KB (1 bank) mirrors to fill 32KB, 32KB (2 banks) maps directly
        this.prgMask = cart.prgRom.length - 1;
    }
    cpuRead(addr) {
        if (addr >= 0x8000) {
            return this.prgRom[(addr - 0x8000) & this.prgMask];
        }
        return 0;
    }
    cpuWrite(_addr, _value) {
        // NROM has no writable registers
    }
    ppuRead(addr) {
        if (addr < 0x2000) {
            return this.chrRom[addr];
        }
        return 0;
    }
    ppuWrite(addr, value) {
        // CHR RAM write (if no CHR ROM banks)
        if (addr < 0x2000) {
            this.chrRom[addr] = value;
        }
    }
}
