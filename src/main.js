// Browser Entrypoint for Atari 2600 River Raid HTML5 + JS Port
import { RiverRaidGame, ZP } from './game-core.js';
import { CanvasRenderer } from './renderer.js';
import { TiaAudioSynth } from './tia-audio.js';
import { InputController } from './input.js';

const NTSC_FPS = 60;
const FRAME_INTERVAL_MS = 1000 / NTSC_FPS;

export function createBrowserApp(doc = document) {
  const canvas = doc.getElementById('game-canvas');
  if (!canvas) {
    throw new Error('Missing #game-canvas element');
  }

  const game = new RiverRaidGame();
  const renderer = new CanvasRenderer(canvas);
  const audio = new TiaAudioSynth();

  // Pre-advance the initial 80 power-on frames so the attract-mode river & bridge
  // are immediately visible on the very first frame rendered in the browser.
  for (let i = 0; i < 80; i++) {
    game.stepFrame();
  }

  let paused = false;
  let crtEffect = true;
  let showTouchPad = false;
  let lang = (() => {
    try {
      const saved = win.localStorage.getItem('riverRaidLang');
      if (saved === 'en' || saved === 'zh') return saved;
    } catch {}
    return (doc.defaultView?.navigator?.language || '').toLowerCase().startsWith('zh') ? 'zh' : 'en';
  })();

  const I18N = {
    en: {
      pageTitle: 'River Raid (Atari 2600, 1982) — Authentic HTML5 + JS Port',
      title: 'RIVER RAID',
      subtitle: 'Carol Shaw / Activision — Verified Native JavaScript Port',
      btnReset: 'Game Reset / Start (R)',
      btnSelect: 'Game Select 1P/2P (G)',
      fireBtn: 'FIRE',
      hTelemetry: 'Flight Telemetry',
      dtStatus: 'Status',
      dtMode: 'Mode',
      dtPilot: 'Active Pilot',
      dtLevel: 'Section / Block',
      dtLives: 'Reserve Jets',
      dtFuel: 'Fuel Level',
      dtP1: 'P1 Score',
      dtP2: 'P2 Score',
      dtMissile: 'Missile Guidance',
      hControls: 'Controls',
      ctrlReset: 'Start / Reset Game',
      ctrlFire: 'Launch Jet / Fire Missile',
      ctrlSteer: 'Steer Left / Right',
      ctrlSpeed: 'Accelerate / Slow Down',
      ctrlLives: 'Toggle 3 Lives / 30 Lives Mode',
      ctrlSelect: 'Switch 1P / 2P Alternating',
      ctrlDiff: 'Guided (B) / Straight (A) Missile',
      ctrlMisc: 'B&W · Pause · Mute · Fullscreen',
      hScoring: 'Target Scoring',
      tShip: 'Tanker Ship',
      tHeli: 'Helicopter',
      tFuel: 'Fuel Depot',
      tJet: 'Enemy Jet',
      tBridge: 'Checkpoint Bridge',
      tBonus: 'Bonus Jet',
      p30: '30 PTS',
      p60: '60 PTS',
      p80: '80 PTS',
      p100: '100 PTS',
      p500: '500 PTS',
      p10k: 'Every 10,000'
    },
    zh: {
      pageTitle: 'River Raid 运河大战（Atari 2600, 1982）— 原生 HTML5 + JS 复刻版',
      title: 'RIVER RAID 运河大战',
      subtitle: 'Carol Shaw / Activision · 原版 ROM 逐帧校验复刻版',
      btnReset: '开始 / 重置 (R)',
      btnSelect: '模式选择 1P/2P (G)',
      fireBtn: '开火',
      hTelemetry: '飞行遥测 Telemetry',
      dtStatus: '当前状态',
      dtMode: '游戏模式',
      dtPilot: '当前飞行员',
      dtLevel: '关卡 / 区块',
      dtLives: '备用战机',
      dtFuel: '剩余燃油',
      dtP1: '1P 得分',
      dtP2: '2P 得分',
      dtMissile: '导弹模式',
      hControls: '按键说明 Controls',
      ctrlReset: '开始 / 重置游戏',
      ctrlFire: '起飞 / 发射导弹',
      ctrlSteer: '左右转向',
      ctrlSpeed: '加速 / 减速',
      ctrlLives: '切换 3 命 / 30 命模式',
      ctrlSelect: '切换 1P / 2P 交替模式',
      ctrlDiff: '制导 (B) / 直射 (A) 导弹',
      ctrlMisc: '黑白 · 暂停 · 静音 · 全屏',
      hScoring: '目标计分 Scoring',
      tShip: '油轮 Tanker',
      tHeli: '直升机 Heli',
      tFuel: '油库 FUEL',
      tJet: '敌机 Jet',
      tBridge: '大桥 Bridge',
      tBonus: '奖励战机',
      p30: '30 分',
      p60: '60 分',
      p80: '80 分',
      p100: '100 分',
      p500: '500 分',
      p10k: '每 10,000 分'
    }
  };

  // UI elements
  const ui = {
    btnLang: doc.getElementById('btn-lang'),
    btnReset: doc.getElementById('btn-reset'),
    btnSelect: doc.getElementById('btn-select'),
    btnLivesMode: doc.getElementById('btn-lives-mode'),
    btnDifficulty: doc.getElementById('btn-difficulty'),
    btnColorMode: doc.getElementById('btn-tv-type'),
    btnPause: doc.getElementById('btn-pause'),
    btnMute: doc.getElementById('btn-mute'),
    btnCrt: doc.getElementById('btn-crt'),
    btnFullscreen: doc.getElementById('btn-fullscreen'),
    btnTouchpad: doc.getElementById('btn-touchpad'),
    touchDeck: doc.getElementById('touch-deck'),
    screenFrame: doc.getElementById('screen-frame'),
    statState: doc.getElementById('stat-state'),
    statVariation: doc.getElementById('stat-variation'),
    statPlayer: doc.getElementById('stat-player'),
    statLevel: doc.getElementById('stat-level'),
    statLives: doc.getElementById('stat-lives'),
    statFuel: doc.getElementById('stat-fuel'),
    statScore1: doc.getElementById('stat-score1'),
    statScore2: doc.getElementById('stat-score2'),
    statMissileMode: doc.getElementById('stat-missile-mode'),
    bannerHint: doc.getElementById('banner-hint')
  };

  function isFullscreenActive() {
    return Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
  }

  function applyStaticLanguage() {
    const dict = I18N[lang];
    doc.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    doc.title = dict.pageTitle;
    doc.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key && dict[key]) {
        el.textContent = dict[key];
      }
    });
    if (ui.btnLang) {
      ui.btnLang.textContent = lang === 'zh' ? '切换英文 EN' : '切换中文';
    }
  }

  function syncUiControls() {
    const snap = game.getStatusSnapshot();
    const is30 = snap.startingLives === 30;
    const isFs = isFullscreenActive();
    const isZh = lang === 'zh';

    const stateLabelsZh = {
      'ATTRACT / GAME OVER': '演示 / 结束',
      'READY': '待命起飞',
      'RESPAWNING': '部署中',
      'RUNNING': '飞行中'
    };

    if (ui.statState) {
      ui.statState.textContent = isZh
        ? (paused ? '已暂停' : (stateLabelsZh[snap.stateLabel] || snap.stateLabel))
        : (paused ? 'PAUSED' : snap.stateLabel);
    }
    if (ui.statVariation) {
      ui.statVariation.textContent = isZh
        ? (snap.gameVariation === 1 ? '单人 1P' : '双人 2P')
        : `${snap.gameVariation}P (Game ${snap.gameVariation})`;
    }
    if (ui.statPlayer) {
      ui.statPlayer.textContent = isZh ? `玩家 ${snap.activePlayer}` : `Player ${snap.activePlayer}`;
    }
    if (ui.statLevel) {
      ui.statLevel.textContent = isZh
        ? `第 ${snap.level} 关 (${17 - snap.sectionBlock}/16)`
        : `Sec ${snap.level} (Blk ${17 - snap.sectionBlock}/16)`;
    }
    if (ui.statLives) {
      ui.statLives.textContent = isZh
        ? `${snap.lives} (${is30 ? '30命' : '3命'})`
        : `${snap.lives} (${is30 ? '30-Life' : '3-Life'})`;
    }
    if (ui.statFuel) ui.statFuel.textContent = `${snap.fuelPercent}%`;
    if (ui.statScore1) ui.statScore1.textContent = snap.scoreP1;
    if (ui.statScore2) ui.statScore2.textContent = snap.scoreP2;
    if (ui.statMissileMode) {
      ui.statMissileMode.textContent = isZh
        ? (snap.guidedMissiles ? 'B (制导)' : 'A (直射)')
        : (snap.guidedMissiles ? 'B (Guided)' : 'A (Straight)');
    }

    if (ui.btnLivesMode) {
      ui.btnLivesMode.textContent = isZh
        ? (is30 ? '生命：30 命街机 (L)' : '生命：3 命原版 (L)')
        : (is30 ? 'Lives: 30 (Arcade) (L)' : 'Lives: 3 (Original) (L)');
      ui.btnLivesMode.setAttribute('aria-pressed', String(is30));
    }

    if (ui.btnDifficulty) {
      ui.btnDifficulty.textContent = isZh
        ? (snap.guidedMissiles ? '难度：B (制导导弹)' : '难度：A (直射导弹)')
        : (snap.guidedMissiles ? 'Difficulty: B (Guided)' : 'Difficulty: A (Straight)');
      ui.btnDifficulty.setAttribute('aria-pressed', String(!snap.guidedMissiles));
    }

    if (ui.btnColorMode) {
      ui.btnColorMode.textContent = isZh
        ? (snap.colorMode ? '电视：彩色' : '电视：黑白')
        : (snap.colorMode ? 'TV Type: Color' : 'TV Type: B&W');
      ui.btnColorMode.setAttribute('aria-pressed', String(!snap.colorMode));
    }

    if (ui.btnPause) {
      ui.btnPause.textContent = isZh
        ? (paused ? '继续 (P)' : '暂停 (P)')
        : (paused ? 'Resume (P)' : 'Pause (P)');
      ui.btnPause.setAttribute('aria-pressed', String(paused));
    }

    if (ui.btnMute) {
      ui.btnMute.textContent = isZh
        ? (audio.muted ? '音效：静音 (M)' : '音效：开 (M)')
        : (audio.muted ? 'Audio: Muted (M)' : 'Audio: On (M)');
      ui.btnMute.setAttribute('aria-pressed', String(audio.muted));
    }

    if (ui.btnCrt) {
      ui.btnCrt.textContent = isZh
        ? (crtEffect ? 'CRT 扫描线：开' : 'CRT 扫描线：关')
        : (crtEffect ? 'CRT Scanlines: On' : 'CRT Scanlines: Off');
      ui.btnCrt.setAttribute('aria-pressed', String(crtEffect));
    }

    if (ui.btnFullscreen) {
      ui.btnFullscreen.textContent = isZh
        ? (isFs ? '退出全屏 (X)' : '全屏 (X)')
        : (isFs ? 'Exit Fullscreen (X)' : 'Fullscreen (X)');
      ui.btnFullscreen.setAttribute('aria-pressed', String(isFs));
    }

    if (ui.btnTouchpad) {
      ui.btnTouchpad.textContent = isZh
        ? (showTouchPad ? '虚拟手柄：开' : '虚拟手柄：关')
        : (showTouchPad ? 'On-Screen Pad: On' : 'On-Screen Pad: Off');
      ui.btnTouchpad.setAttribute('aria-pressed', String(showTouchPad));
    }

    if (ui.touchDeck) {
      ui.touchDeck.hidden = !showTouchPad;
    }

    if (ui.bannerHint) {
      if (isZh) {
        if (paused) {
          ui.bannerHint.textContent = '游戏已暂停 — 按 P 或点击“继续”恢复任务。';
        } else if (snap.gameMode === 0xFF) {
          ui.bannerHint.textContent = '演示 / 游戏结束 — 按 R（或点击“开始 / 重置”）开始新任务！';
        } else if (snap.gameMode === 48) {
          ui.bannerHint.textContent = '跑道待命 — 按 空格 / Z / 开火 或推动方向键即可起飞！';
        } else if (snap.gameMode > 0 && snap.gameMode < 128) {
          ui.bannerHint.textContent = '正在将战机部署至大桥检查点...';
        } else {
          ui.bannerHint.textContent = '任务进行中 — 炸毁大桥推进关卡，飞越 FUEL 油库补充燃油。';
        }
      } else {
        if (paused) {
          ui.bannerHint.textContent = 'Game Paused — Press P or click Resume to continue.';
        } else if (snap.gameMode === 0xFF) {
          ui.bannerHint.textContent = 'Attract / Game Over — Press R (or click Game Reset) to start a new mission!';
        } else if (snap.gameMode === 48) {
          ui.bannerHint.textContent = 'Ready on Runway — Press Space / Z / Fire or move Joystick to launch!';
        } else if (snap.gameMode > 0 && snap.gameMode < 128) {
          ui.bannerHint.textContent = 'Deploying jet to bridge checkpoint...';
        } else {
          ui.bannerHint.textContent = 'Mission Active — Destroy bridges to advance sections. Fly over FUEL depots to refuel.';
        }
      }
    }
  }

  function togglePause() {
    paused = !paused;
    if (paused) {
      audio.updateFromTia({ audc0: 0, audf0: 0, audv0: 0, audc1: 0, audf1: 0, audv1: 0 });
    } else {
      audio.updateFromTia(game.tia);
    }
    syncUiControls();
  }

  function toggleMute() {
    audio.ensureStarted();
    audio.toggleMuted();
    syncUiControls();
  }

  function toggleColorMode() {
    game.inputState.colorMode = !game.inputState.colorMode;
    syncUiControls();
  }

  function toggleDifficulty() {
    const nextPro = !game.inputState.p0ProDifficulty;
    game.inputState.p0ProDifficulty = nextPro;
    game.inputState.p1ProDifficulty = nextPro;
    syncUiControls();
  }

  function toggleLivesMode() {
    const nextLives = game.startingLives === 30 ? 3 : 30;
    game.setStartingLives(nextLives);
    syncUiControls();
  }

  function toggleFullscreen() {
    const target = ui.screenFrame || canvas;
    if (!isFullscreenActive()) {
      const req = target.requestFullscreen || target.webkitRequestFullscreen;
      if (req) {
        req.call(target).catch(() => {});
      }
    } else {
      const exit = doc.exitFullscreen || doc.webkitExitFullscreen;
      if (exit) {
        exit.call(doc).catch(() => {});
      }
    }
  }

  doc.addEventListener('fullscreenchange', syncUiControls);
  doc.addEventListener('webkitfullscreenchange', syncUiControls);

  const input = new InputController(game, {
    onUserGesture: () => audio.ensureStarted(),
    onTogglePause: togglePause,
    onToggleMute: toggleMute,
    onToggleColorMode: toggleColorMode,
    onToggleDifficulty: toggleDifficulty,
    onToggleLivesMode: toggleLivesMode,
    onToggleFullscreen: toggleFullscreen
  });

  input.bindDomEvents(doc);

  if (ui.btnReset) {
    ui.btnReset.addEventListener('click', () => {
      audio.ensureStarted();
      if (paused) paused = false;
      input.triggerResetPulse(2);
    });
  }

  if (ui.btnSelect) {
    ui.btnSelect.addEventListener('click', () => {
      audio.ensureStarted();
      if (paused) paused = false;
      input.triggerSelectPulse(2);
    });
  }

  if (ui.btnLivesMode) {
    ui.btnLivesMode.addEventListener('click', () => {
      audio.ensureStarted();
      toggleLivesMode();
    });
  }

  if (ui.btnDifficulty) {
    ui.btnDifficulty.addEventListener('click', () => {
      audio.ensureStarted();
      toggleDifficulty();
    });
  }

  if (ui.btnColorMode) {
    ui.btnColorMode.addEventListener('click', () => {
      audio.ensureStarted();
      toggleColorMode();
    });
  }

  if (ui.btnPause) {
    ui.btnPause.addEventListener('click', () => {
      audio.ensureStarted();
      togglePause();
    });
  }

  if (ui.btnMute) {
    ui.btnMute.addEventListener('click', () => {
      toggleMute();
    });
  }

  if (ui.btnCrt && ui.screenFrame) {
    ui.btnCrt.addEventListener('click', () => {
      crtEffect = !crtEffect;
      ui.screenFrame.classList.toggle('crt-scanlines', crtEffect);
      syncUiControls();
    });
  }

  if (ui.btnFullscreen) {
    ui.btnFullscreen.addEventListener('click', () => {
      toggleFullscreen();
    });
  }

  if (ui.btnLang) {
    ui.btnLang.addEventListener('click', () => {
      lang = lang === 'zh' ? 'en' : 'zh';
      try {
        win.localStorage.setItem('riverRaidLang', lang);
      } catch {}
      applyStaticLanguage();
      syncUiControls();
    });
  }

  if (ui.btnTouchpad) {
    ui.btnTouchpad.addEventListener('click', () => {
      showTouchPad = !showTouchPad;
      syncUiControls();
    });
  }

  // Initial render
  applyStaticLanguage();
  renderer.render(game.frameBuffer);
  syncUiControls();

  // 60 Hz NTSC frame loop
  let lastTime = performance.now();
  let accumulator = 0;

  function rafLoop(now) {
    const dt = Math.min(now - lastTime, 100);
    lastTime = now;

    if (!paused) {
      accumulator += dt;
      let stepped = false;
      while (accumulator >= FRAME_INTERVAL_MS) {
        input.syncBeforeFrame();
        game.stepFrame();
        accumulator -= FRAME_INTERVAL_MS;
        stepped = true;
      }
      if (stepped) {
        renderer.render(game.frameBuffer);
        audio.updateFromTia(game.tia);
        syncUiControls();
      }
    }

    requestAnimationFrame(rafLoop);
  }

  requestAnimationFrame(rafLoop);

  // Expose instance for debugging / automated inspection
  window.__riverRaidApp = { game, renderer, audio, input, ZP };
  return window.__riverRaidApp;
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => createBrowserApp(document));
  } else {
    createBrowserApp(document);
  }
}
