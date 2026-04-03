import { NES } from './nes.js';
import { Renderer } from './renderer.js';
import { AudioOutput } from './audio-output.js';
import { bindKeyboard } from './controller.js';

const DEFAULT_ROM_URL = new URL('../mario.nes', import.meta.url).href;

async function tryFetchDefaultRom() {
  try {
    const response = await fetch(DEFAULT_ROM_URL);
    if (!response.ok) return null;
    return await response.arrayBuffer();
  } catch {
    return null;
  }
}

function waitRomFromFileInput(input) {
  return new Promise((resolve) => {
    input.addEventListener(
      'change',
      async () => {
        const file = input.files && input.files[0];
        if (file) {
          resolve(await file.arrayBuffer());
        }
      },
      { once: true },
    );
  });
}

async function main() {
  const canvas = document.getElementById('screen');
  const status = document.getElementById('status');
  const muteBtn = document.getElementById('mute-btn');
  const romLabel = document.getElementById('rom-label');
  const romFile = document.getElementById('rom-file');

  if (!canvas) {
    throw new Error('Canvas element not found');
  }

  const bootCtx = canvas.getContext('2d');
  if (bootCtx) {
    bootCtx.fillStyle = '#ffffff';
    bootCtx.fillRect(0, 0, canvas.width, canvas.height);
  }

  status.textContent = '正在加载 ROM...';
  let romBuffer = await tryFetchDefaultRom();

  if (!romBuffer) {
    status.textContent =
      '未找到同目录下的 mario.nes。请将 .nes 放在网站根目录，或点击下方选择文件。';
    if (romLabel) romLabel.hidden = false;
    if (!romFile) {
      status.textContent += '（页面缺少文件选择控件）';
      return;
    }
    romBuffer = await waitRomFromFileInput(romFile);
    if (romLabel) romLabel.hidden = true;
  }

  status.textContent = 'Initializing...';
  const nes = new NES(romBuffer);
  nes.reset();

  const renderer = new Renderer(canvas);
  bindKeyboard(nes.controller1);

  const audio = new AudioOutput();
  audio.connectAPU(nes.apu);
  await audio.init();

  const resumeAudio = async () => {
    await audio.resume();
    document.removeEventListener('click', resumeAudio);
    document.removeEventListener('keydown', resumeAudio);
  };
  document.addEventListener('click', resumeAudio);
  document.addEventListener('keydown', resumeAudio);

  const syncMuteButton = (muted) => {
    if (!muteBtn) return;
    muteBtn.textContent = muted ? 'Unmute (M)' : 'Mute (M)';
    muteBtn.classList.toggle('is-muted', muted);
  };

  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      syncMuteButton(audio.toggleMute());
    });
  }
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyM') {
      syncMuteButton(audio.toggleMute());
    }
  });

  status.textContent =
    'Arrow keys/WASD: move | X/K: A | Z/J: B | Enter: Start | Shift: Select | M: Mute';

  let lastTime = 0;
  const FRAME_TIME = 1000 / 60.0988;

  function loop(timestamp) {
    if (lastTime === 0) lastTime = timestamp;

    const elapsed = timestamp - lastTime;

    if (elapsed >= FRAME_TIME) {
      lastTime = timestamp - (elapsed % FRAME_TIME);
      nes.frame();
      renderer.render(nes.ppu.framebuffer);
    }

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
}

main().catch(console.error);
