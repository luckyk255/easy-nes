# NES 网页模拟器

在浏览器里「假装」是一台红白机（NES）：用 JavaScript 读出游戏卡带文件（`.nes` ROM），在内存里模拟当年的 CPU、图像和声音芯片，再把画面画到网页上的画布（Canvas）里。

**特点**：只有 **HTML + JavaScript**，没有 React/Vue，也没有 Webpack/Vite；用任意静态文件服务器打开整个文件夹就能玩。

**在线试玩**（无需本地环境）：[https://luckyk255.github.io/easy-nes/](https://luckyk255.github.io/easy-nes/)

---

## 小白也能懂的原理（先懂「在干什么」，再跑起来）

### 一句话

游戏 ROM 里存的是当年红白机 CPU 能执行的**程序**和**图块数据**。本项目的 JavaScript 在内存里**假装**成那台机器：按同样的规则执行指令、算像素、算声音，最后把结果画到网页的 `<canvas>` 上、用 Web Audio 播出来。

### 用比喻理解各部件

| 真机里的东西 | 在本项目里大概对应 | 它负责什么 |
|-------------|-------------------|-----------|
| 游戏卡带 | `cartridge.js` + `mapper.js` | 读 `.nes` 文件头，取出程序（PRG）和图块（CHR）；Mapper 决定「CPU 访问某地址时实际读到卡带上哪一块」（目前只实现最简单的 Mapper 0） |
| CPU（6502） | `cpu.js` | 执行 ROM 里的游戏逻辑：算碰撞、读手柄、往显存写字等 |
| 图像芯片（PPU） | `ppu.js` | 根据显存和 CHR 里的图案，算出每一行、每一个像素该是什么颜色 |
| 声音芯片（APU） | `apu/`、`audio-output.js` | 按寄存器状态生成方波、三角波、噪声等样本；`audio-output.js` 交给浏览器扬声器 |
| 内存与地址 | `bus.js` | CPU 读写的「地址」像门牌号：总线根据范围把请求转给 **RAM**、**PPU 寄存器**、**手柄**、**APU** 或 **卡带** |
| 手柄 | `controller.js` | 把键盘按键变成游戏能读的 8 位手柄状态 |
| 屏幕 | `index.html` 里的 canvas + `renderer.js` | 把 PPU 算好的 `framebuffer` 画成你能看到的画面 |
| 总指挥 | `nes.js` | 把上面拼成一台主机；**一帧**里循环执行 `step()`，直到 PPU 走完一整屏扫描 |

### 数据怎么流（从文件到画面）

```mermaid
flowchart LR
  ROM[".nes 文件"] --> Parse["parseRom / Mapper"]
  Parse --> CPU["CPU 执行程序"]
  Parse --> PPU["PPU 渲染"]
  CPU --> Bus["总线 read/write"]
  Bus --> PPU
  Bus --> APU["APU"]
  Bus --> Pad["手柄"]
  PPU --> FB["framebuffer"]
  FB --> Canvas["Canvas 显示"]
  APU --> Spk["扬声器"]
```

### 一帧里程序在做什么？（和 `nes.js` 对齐）

浏览器用 `requestAnimationFrame` 尽量以约 **60 次/秒** 调用你的循环（见 `main.js`）。每次循环里会做一件大事：**跑完一整帧 NES 画面**。

1. `nes.frame()` 会循环调用 `step()`，直到 PPU 的「第几帧」计数增加——表示**这一屏扫描结束了**。
2. 每次 `step()` 大致是：**CPU 执行一条指令**（耗费的周期数不固定），同时 PPU 按 **3 倍 CPU 时钟** 推进（真机里图像芯片更快），APU 按 **1 倍** 推进。这样 CPU、图像、声音的时间关系与真机一致。
3. 若游戏触发了 **OAM DMA**（把一页内存批量拷进精灵显存），总线会暂停正常指令，先做完 DMA，再回来——代码里对 DMA 有单独分支。
4. PPU 在特定时刻会请求 **NMI**（一种中断），让 CPU 知道「一帧画完了，可以处理下一帧逻辑了」——`checkNmi()` 把这件事交给 CPU。

跑完 `nes.frame()` 后，`renderer.render(nes.ppu.framebuffer)` 把这帧像素画到 canvas 上。

### 和 `main.js` 的对应关系（启动顺序）

1. 用 `fetch` 读同目录的 `mario.nes`，或让用户选文件 → 得到 `ArrayBuffer`。
2. `new NES(romBuffer)`：解析 ROM、创建 CPU / PPU / APU / 总线 / 手柄并连线。
3. `nes.reset()`：各部件回到上电初始状态。
4. `bindKeyboard`：键盘连到 `controller1`。
5. `AudioOutput` 连接 APU，用户点一下页面后 `resume()`，浏览器才允许出声。
6. 游戏循环：`nes.frame()` + `renderer.render()`，周而复始。

### 读完这段后，代码从哪份文件看起？

1. `index.html`：页面长什么样。  
2. `src/main.js`：ROM 从哪来、循环怎么写。  
3. `src/nes.js`：一帧与一步的时序。  
4. `src/bus.js`：地址怎么分发。  
5. 再按需深入 `cpu.js`、`ppu.js`、`cartridge.js`。

---

## 新手怎么运行（照着做即可）

### 1. 准备环境

- **任选其一即可**：已安装 **Python 3**，或已安装 **Node.js**（带 `npx`，用来跑 `serve`）。
- 也可以改用 [VS Code 的 Live Server 插件](https://marketplace.visualstudio.com/items?itemName=ritwickdey.LiveServer) 等工具，原理相同。
- 使用 **Chrome / Edge / Firefox** 等现代浏览器。

### 2. 打开终端，进入项目根目录

**根目录**指含有 `index.html` 和 `src` 的那一层（下面一步启动服务器时也必须在这个目录执行，否则页面会找不到脚本或 ROM）。

- **Windows**：打开 **PowerShell** 或 **命令提示符**（**两种任选其一即可**，后面 `cd`、`python` 命令用法相同）；或在资源管理器中进入该文件夹，在地址栏输入 `powershell` 后回车。
- **macOS**：打开 **终端（Terminal）**；可先输入 `cd `（末尾保留一个空格），再把访达里的项目文件夹**拖进终端窗口**，路径会自动填入，回车即可。
- **编辑器**：在 VS Code / Cursor 里用「在集成终端中打开」或 **文件 → 打开文件夹** 选中本仓库后，终端默认就在项目根目录。

在终端里执行 `cd`，后面跟你的本机路径（下面只是占位，请换成真实路径）：

```bash
cd /path/to/easy-nes
```

Windows 下若路径里有空格，请给整段路径加引号，例如：`cd "D:\My Projects\easy-nes"`。

### 3. 启动静态服务器

下面两种方式**任选其一**（都要先在**项目根目录**打开终端）。

**方式 A：Python**

```bash
python -m http.server 8080
```

看到类似 `Serving HTTP on ... port 8080` 就表示成功。浏览器里打开：`http://localhost:8080`。

**方式 B：Node（无需全局安装，`npx` 会临时拉取 `serve`）**

```bash
npx --yes serve .
```

终端里会打印本地访问地址，一般是 `http://localhost:3000`（若端口被占用，工具会自动换端口，**以终端里显示的为准**）。

### 4. 用浏览器打开

按上一步你选的方式，在地址栏输入对应地址，例如：

- 用了 Python：`http://localhost:8080`
- 用了 `npx serve`：看终端输出（常见为 `http://localhost:3000`）

### 5. 游戏文件（ROM）

- **方式 A**：把 ROM 命名为 `mario.nes`，放在 **和 `index.html` 同一层**（项目根目录）。页面会自动尝试加载它。
- **方式 B**：没有放文件也没关系，页面上会出现 **「选择 ROM」**，点一下从电脑里选一个 `.nes` 文件。

> **注意**：ROM 是游戏厂商的版权内容，请只使用你有权使用的文件；本仓库不附带商业游戏 ROM。

---

## 为什么不能双击打开 `index.html`？

现代浏览器对 **本地文件**（地址以 `file://` 开头）限制很多：网页里的 JavaScript **模块**和 **fetch 读文件**经常被拦。  
所以要用 `python -m http.server` 这种方式，把文件夹当成一个小网站访问（地址是 `http://...`），模拟器才能正常加载脚本和 ROM。

---

## 项目里都有什么？（文件夹说明）

```text
easy-nes/
├── index.html          ← 网页外壳：画布、按钮、说明文字
├── mario.nes           ← （可选）默认 ROM，和 index.html 同级
└── src/
    ├── main.js         ← 程序入口：加载 ROM、初始化、游戏主循环
    ├── nes.js          ← 把 CPU / PPU / APU / 手柄等「拼成一台主机」
    ├── cpu.js          ← 模拟 6502 处理器（执行游戏程序指令）
    ├── ppu.js          ← 模拟图像芯片（算出每一帧像素）
    ├── bus.js          ← 「总线」：CPU 读写内存时，把请求分发给 RAM / PPU / 手柄等
    ├── cartridge.js    ← 解析 .nes 文件头，取出程序与图块数据
    ├── mapper.js       ← 卡带映射芯片（目前只支持最简单的 Mapper 0）
    ├── controller.js   ← 键盘映射成手柄按键
    ├── renderer.js     ← 把模拟器里的画面数据画到 Canvas 上
    ├── palette.js      ← NES 官方配色表
    ├── audio-output.js ← 用 Web Audio 把模拟出的声音播出来
    └── apu/            ← 模拟声音芯片（方波、三角波、噪声等）
        ├── apu.js
        ├── pulse-channel.js
        ├── triangle-channel.js
        ├── noise-channel.js
        └── …
```

**阅读顺序建议**（想懂代码时）：

1. `index.html` → 看页面上有哪些元素。  
2. `src/main.js` → 看整体流程：加载 ROM → `new NES()` → 每帧 `nes.frame()` → `renderer.render()`。  
3. `src/nes.js` → 看一帧里 CPU 和 PPU 怎么同步推进。  
4. 再按需深入 `cpu.js`、`ppu.js` 等。

---

## 运行时在发生什么？（超简流程）

1. 浏览器加载 `index.html`，执行 `src/main.js`。  
2. `main.js` 用 `fetch` 或你选的文件，读出 ROM 的二进制数据。  
3. `NES` 解析 ROM，创建 CPU、PPU、APU、总线、手柄。  
4. 浏览器每一帧调用 `requestAnimationFrame`：调用 `nes.frame()`，内部会执行大量 CPU 指令，PPU 跟着推进扫描线，凑齐一屏图像。  
5. `renderer` 把这一屏颜色写到 Canvas；`AudioOutput` 从 APU 取样本交给扬声器。

---

## 键盘怎么对应手柄？

| 网页上的操作 | 手柄键 |
|-------------|--------|
| 方向键 / WASD | 方向 |
| X 或 K | A |
| Z 或 J | B |
| Enter | Start |
| 左右 Shift | Select |
| M | 静音 |

第一次点页面或按键后，浏览器才允许出声（防网页自动播放骚扰用户）。

---

## 常见问题

| 现象 | 可能原因 |
|------|----------|
| `main.js` 404 | `index.html` 里 `<script src="...">` 路径要和实际文件夹一致（当前应为 `./src/main.js`）。 |
| ROM 加载失败 | ROM 没放在根目录且没用「选择 ROM」；或服务器不是在**项目根目录**启动的。 |
| 黑屏 / 报错 Unsupported mapper | 该游戏不是 Mapper 0，本模拟器暂未实现其他 Mapper。 |
| 没声音 | 先随便点一下页面或按键盘，再试；或点「Mute」确认没静音。 |

---

## 技术栈一句话

**HTML5 Canvas** 画图 + **Web Audio API** 发声 + **原生 ES Module** 组织多文件脚本，全部是浏览器里直接运行的 JavaScript。

若你愿意继续扩展，典型方向是：**增加更多 Mapper**、**存档**、**手柄 API**、或 **UI 选 ROM** 等。
