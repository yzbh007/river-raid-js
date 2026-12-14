# River Raid（Atari 2600, 1982）— HTML5 + JavaScript 原生移植版

本项目是 Activision 经典游戏 **《River Raid》（《运河大战》，1982 年由 Carol Shaw 为 Atari 2600 VCS 设计编写）** 的原生 HTML5、CSS 与 JavaScript ES Module 移植版。

与浏览器中直接运行通用 6502/VCS 模拟器的做法不同，本项目将原版 ROM 的全部核心程序逻辑、零页内存状态（`$80..$FD`）、160 扫描线显示内核（Display Kernel）、硬件碰撞锁存器（`CXM0P`、`CXP0FB`、`CXP1FB`、`CXM0FB`、`CXPPMM`）以及双通道 TIA 多项式音频合成直接翻译为模块化 JavaScript，并对照原始 ROM 进行了逐帧差分校验。

![River Raid 运行界面截图](assets/screenshot.png)

---

## 如何运行与启动

本项目**无任何第三方依赖**，无需执行 `npm install`，只需本机已安装支持 ES Module 的 **Node.js**。

### 1. 启动游戏

在项目根目录执行：

```bash
npm start
```

启动后在浏览器中打开：

```text
http://localhost:8080
```

> 说明：由于项目使用原生浏览器 ES Module，不能直接双击打开 `index.html`，必须通过 HTTP 服务访问。`npm start` 会使用 Node.js 内置的 `node:http` 在 `8080` 端口启动静态服务器。

### 2. 常用校验与构建命令

```bash
npm run check      # 运行冒烟测试（文件完整性、核心玩法、帧缓冲渲染、输入映射与 TIA 音频）
npm run verify     # 运行 ROM 数据表与 1,885+ 帧逐帧差分校验（需自备 baserom.a26）
npm run generate   # 从 baserom.a26 重新生成 src/rom-data.js（需自备 baserom.a26）
```

> 说明：`npm start` 与 `npm run check` **无需**原版 ROM 即可直接运行。出于版权原因，本仓库不包含原版 ROM 与外部参考源码（已通过 `.gitignore` 排除 `reference/`）；如需运行 `verify` 或 `generate`，请自行准备原版 4KB NTSC ROM `baserom.a26`（SHA-1: `40329780402f8247f294fe884ffc56cc3da0c62d`）并放置于 `reference/river-raid-wiz-main/baserom.a26`。

### 3. 基本操作

| 按键 | 功能 |
| :--- | :--- |
| `↑ / ↓ / ← / →` 或 `W / S / A / D` | 加速 / 减速 / 左右转向 |
| `Space` / `Z` / `Enter` | 起飞 / 发射导弹 |
| `R` / `F2` | 重置 / 开始游戏（Game Reset） |
| `G` / `F1` | 切换 1P / 2P 交替模式（Game Select） |
| `L` | 切换 3 条命（原版）/ 30 条命模式 |
| `T` / `F` | 切换导弹制导难度（B: 制导 / A: 直射） |
| `B` / `P` / `M` / `X` | 黑白电视模式 / 暂停 / 静音 / 全屏 |

---

## 开发参照与资料来源

本项目的代码、数据与音视频还原主要参照以下资料：

1. **原始 ROM 与 Wiz 工程参考（外部参考，未随仓库分发）**
   - 来源：GitHub 开源项目 [lhsazevedo/river-raid-wiz](https://github.com/lhsazevedo/river-raid-wiz)。
   - 核心参考文件为原始 4KB NTSC 卡带二进制文件 `baserom.a26`（SHA-1: `40329780402f8247f294fe884ffc56cc3da0c62d`）以及兼容性微调后的 `baserom.asm`（由 Steve Engelhardt 在原反汇编顶部补充 `TIA_BASE_READ_ADDRESS = $30` 以兼容 `vcs.h` v1.05，并附少量行尾注释）。
   - 该工程中的 `src/main.wiz`、`src/vcs.wiz` 与 `symbols` 提供了 Wiz 语言重写对照和符号地址参考（JS 运行时与冒烟测试不依赖这些文件）。

2. **完整反汇编注释源码（外部参考，未随仓库分发）**
   - 原作版权归 **Activision（1982）**，原版设计师与 6502 程序员为 **Carol Shaw**。
   - 该份带完整标签与注释的 6502 反汇编源码（`River Raid.asm`）由知名 Atari 2600 开发者 **Thomas Jentzsch (JTZ)** 分析整理，于 **2001 年 8 月 13 日（v0.9）** 发布于 **Stella 邮件列表（Stella mailing list）** 及 AtariAge 等 Atari 2600 开发社区。
   - 本项目将其作为逻辑蓝图，与 `baserom.asm` 互为印证。

3. **Atari 2600 / TIA 硬件规范（*Stella Programmer's Guide* 等）**
   - 汇编源码只体现对硬件寄存器的读写，而图形显示、碰撞与声音还原依赖 Atari 2600 TIA 芯片硬件规范：
     - **图形扫描线机制**：Playfield（`PF0/PF1/PF2`）左右镜像、Player（`GRP0/GRP1`）点阵、`NUSIZ` 缩放/多副本与 `QUAD_SIZE` 的 `+1` 时钟延迟、`HMOVE` 左侧 8px 黑边消隐。
     - **硬件碰撞锁存器**：`CXM0P`、`CXP0FB`、`CXP1FB`、`CXM0FB`、`CXPPMM`。
     - **TIA 多项式音频**：`AUDC0/1`、`AUDF0/1`、`AUDV0/1` 寄存器驱动的 4/5/9-bit LFSR 噪声与分频合成。
     - **NTSC 视觉标准**：Stella 标准 NTSC 128 色 TIA 调色板，以及将 `160×199` 非正方形像素按 **4:3** CRT 电视比例拉伸显示。

---

## 开发过程

1. **ROM 数据提取（数据层）**
   - 编写 [scripts/generate-rom-data.js](scripts/generate-rom-data.js)，从 `baserom.a26` 的 `$FB00–$FFFF` 字节精确切片提取 Playfield 地形表（`$FC00..$FDFF`）、交错精灵点阵（`$FE00..$FEFF`）、数字与版权图标（`$FB00..$FBFF`）、颜色表（`$FF00..$FFFF`）以及初始化表，生成 [src/rom-data.js](src/rom-data.js)，并内置 Stella 标准 NTSC 128 色调色板。

2. **6502 游戏逻辑与显示内核直译（核心层）**
   - 对照 `baserom.asm` / `River Raid.asm`，在 [src/game-core.js](src/game-core.js) 中精确复现零页变量布局（`$80..$FD`）、16 位 LFSR 河道/区块生成器（`NextRandom16`）、`CalcPosX`/`xMoveEnemy` 水平定位算法、160 行 `DisplayKernel` + 底部状态栏 `DisplayState`、逐区块硬件碰撞检测、1P/2P 状态交换以及 `DoSound` 音效寄存器更新。

3. **TIA 音频、帧渲染与前端交互（表现层）**
   - [src/tia-audio.js](src/tia-audio.js)：基于 Web Audio API 实时合成双通道 TIA 多项式音频。
   - [src/renderer.js](src/renderer.js)：将 `160×199` 可见扫描线帧缓冲渲染至 Canvas 2D。
   - [src/input.js](src/input.js) 与 [src/main.js](src/main.js)：实现键盘、Gamepad API、移动端触控面板与 60Hz NTSC 主循环。
   - [index.html](index.html) 与 [styles.css](styles.css)：构建 CRT 显示框、Atari 2600 主机拨动开关、飞行遥测面板与全屏 `4:3` 自适应布局，并修正了桥（`QUAD_SIZE`）在 TIA 硬件下的 `+1` 像素对齐与全屏裁切问题。

4. **差分校验与冒烟测试（验证层）**
   - 编写 [scripts/verify-rom.js](scripts/verify-rom.js)，内置极简 6502 CPU 直接执行 `baserom.a26` 作为预言机（Oracle），在 1,885+ 帧运行中逐帧对比零页内存 `$80..$FD` 与 TIA 音频寄存器，确保 100% bit-exact 一致；同时以 [scripts/smoke-check.js](scripts/smoke-check.js) 覆盖基础渲染、输入与音频冒烟测试。

---

## 项目结构

- [index.html](index.html) / [styles.css](styles.css)：浏览器界面、CRT 边框、Atari 2600 主机开关、遥测面板与触控按键。
- [src/rom-data.js](src/rom-data.js)：从 `baserom.a26` 提取的 ROM 数据表与 Stella 标准 NTSC 128 色调色板。
- [src/game-core.js](src/game-core.js)：零页变量布局、随机河道生成、160 行显示内核、硬件碰撞、1P/2P 状态与音效寄存器逻辑。
- [src/tia-audio.js](src/tia-audio.js)：Web Audio API 双通道 TIA 音频合成器。
- [src/renderer.js](src/renderer.js)：`160×199` Canvas 2D 帧缓冲渲染器。
- [src/input.js](src/input.js) & [src/main.js](src/main.js)：键盘/手柄/触控输入映射与 60Hz NTSC 帧循环。
- [scripts/generate-rom-data.js](scripts/generate-rom-data.js)：ROM 数据提取脚本。
- [scripts/smoke-check.js](scripts/smoke-check.js)：快速冒烟测试脚本。
- [scripts/verify-rom.js](scripts/verify-rom.js)：对照 `baserom.a26` 的 ROM 数据表与逐帧差分校验脚本。
