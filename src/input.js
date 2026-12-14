// Input Controller for River Raid (Keyboard, Gamepad, Touch, and Console Switches)
import { ZP } from './game-core.js';

export class InputController {
  /**
   * @param {import('./game-core.js').RiverRaidGame} game
   * @param {object} callbacks
   */
  constructor(game, callbacks = {}) {
    this.game = game;
    this.callbacks = callbacks;

    this.keysDown = new Set();
    this.touchState = {
      up: false,
      down: false,
      left: false,
      right: false,
      fire: false
    };

    // Frame-counted switch pulses for UI button clicks / single key taps
    this.resetPulseFrames = 0;
    this.selectPulseFrames = 0;
  }

  /**
   * Pulse the Atari 2600 RESET switch for n frames
   */
  triggerResetPulse(frames = 2) {
    this.resetPulseFrames = Math.max(this.resetPulseFrames, frames);
  }

  /**
   * Pulse the Atari 2600 GAME SELECT switch for n frames
   */
  triggerSelectPulse(frames = 2) {
    this.selectPulseFrames = Math.max(this.selectPulseFrames, frames);
  }

  /**
   * Handle keydown event (usable both in browser and in unit/smoke tests)
   */
  handleKeyDown(code, repeat = false) {
    this.keysDown.add(code);
    if (this.callbacks.onUserGesture) {
      this.callbacks.onUserGesture();
    }
    if (repeat) return;

    switch (code) {
      case 'KeyR':
      case 'F2':
        this.triggerResetPulse(2);
        break;
      case 'KeyG':
      case 'F1':
        this.triggerSelectPulse(2);
        break;
      case 'KeyP':
        if (this.callbacks.onTogglePause) this.callbacks.onTogglePause();
        break;
      case 'KeyM':
        if (this.callbacks.onToggleMute) this.callbacks.onToggleMute();
        break;
      case 'KeyB':
        if (this.callbacks.onToggleColorMode) this.callbacks.onToggleColorMode();
        break;
      case 'KeyT':
      case 'KeyF':
        if (this.callbacks.onToggleDifficulty) this.callbacks.onToggleDifficulty();
        break;
      case 'KeyL':
        if (this.callbacks.onToggleLivesMode) this.callbacks.onToggleLivesMode();
        break;
      case 'KeyX':
        if (this.callbacks.onToggleFullscreen) this.callbacks.onToggleFullscreen();
        break;
    }
  }

  /**
   * Handle keyup event
   */
  handleKeyUp(code) {
    this.keysDown.delete(code);
  }

  /**
   * Poll keyboard, touch, and connected gamepads before each frame step
   */
  syncBeforeFrame() {
    const k = this.keysDown;
    const t = this.touchState;

    const primaryUp = k.has('ArrowUp') || k.has('KeyW') || t.up;
    const primaryDown = k.has('ArrowDown') || k.has('KeyS') || t.down;
    const primaryLeft = k.has('ArrowLeft') || k.has('KeyA') || t.left;
    const primaryRight = k.has('ArrowRight') || k.has('KeyD') || t.right;
    const primaryFire = k.has('Space') || k.has('KeyZ') || k.has('Enter') || t.fire;

    const secondaryUp = k.has('KeyI');
    const secondaryDown = k.has('KeyK');
    const secondaryLeft = k.has('KeyJ');
    const secondaryRight = k.has('KeyL');
    const secondaryFire = k.has('ShiftRight') || k.has('Slash');

    // Poll HTML5 Gamepad API if available
    let gp0 = { up: false, down: false, left: false, right: false, fire: false };
    let gp1 = { up: false, down: false, left: false, right: false, fire: false };
    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
      const pads = navigator.getGamepads();
      if (pads && pads[0]) {
        gp0 = this.readGamepadState(pads[0]);
      }
      if (pads && pads[1]) {
        gp1 = this.readGamepadState(pads[1]);
      }
    }

    const activePlayer = this.game.ram[ZP.player];
    const inp = this.game.inputState;

    inp.p0Up = primaryUp || gp0.up;
    inp.p0Down = primaryDown || gp0.down;
    inp.p0Left = primaryLeft || gp0.left;
    inp.p0Right = primaryRight || gp0.right;
    inp.p0Fire = primaryFire || gp0.fire;

    // In 2-player alternating mode, allow primary controls (arrows/WASD/touch/gamepad 0)
    // to also control Player 2 when it is Player 2's turn, in addition to dedicated P2 controls
    const mirrorPrimaryToP2 = activePlayer === 1;
    inp.p1Up = secondaryUp || gp1.up || (mirrorPrimaryToP2 && inp.p0Up);
    inp.p1Down = secondaryDown || gp1.down || (mirrorPrimaryToP2 && inp.p0Down);
    inp.p1Left = secondaryLeft || gp1.left || (mirrorPrimaryToP2 && inp.p0Left);
    inp.p1Right = secondaryRight || gp1.right || (mirrorPrimaryToP2 && inp.p0Right);
    inp.p1Fire = secondaryFire || gp1.fire || (mirrorPrimaryToP2 && inp.p0Fire);

    inp.reset = k.has('KeyR') || k.has('F2') || this.resetPulseFrames > 0;
    inp.select = k.has('KeyG') || k.has('F1') || this.selectPulseFrames > 0;

    if (this.resetPulseFrames > 0) this.resetPulseFrames--;
    if (this.selectPulseFrames > 0) this.selectPulseFrames--;
  }

  readGamepadState(pad) {
    const deadzone = 0.35;
    const ax0 = pad.axes && pad.axes.length > 0 ? pad.axes[0] : 0;
    const ax1 = pad.axes && pad.axes.length > 1 ? pad.axes[1] : 0;
    const btn = (idx) => Boolean(pad.buttons && pad.buttons[idx] && pad.buttons[idx].pressed);

    if (btn(9)) this.triggerResetPulse(2);  // Start -> Reset
    if (btn(8)) this.triggerSelectPulse(2); // Select -> Game Select

    return {
      up: btn(12) || ax1 < -deadzone,
      down: btn(13) || ax1 > deadzone,
      left: btn(14) || ax0 < -deadzone,
      right: btn(15) || ax0 > deadzone,
      fire: btn(0) || btn(1) || btn(2) || btn(7)
    };
  }

  /**
   * Bind DOM event listeners for keyboard and touch controls
   */
  bindDomEvents(rootDoc = document) {
    const preventCodes = new Set([
      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'F1', 'F2'
    ]);

    rootDoc.addEventListener('keydown', (e) => {
      if (preventCodes.has(e.code)) {
        e.preventDefault();
      }
      this.handleKeyDown(e.code, e.repeat);
    });

    rootDoc.addEventListener('keyup', (e) => {
      this.handleKeyUp(e.code);
    });

    window.addEventListener('blur', () => {
      this.keysDown.clear();
      this.touchState.up = false;
      this.touchState.down = false;
      this.touchState.left = false;
      this.touchState.right = false;
      this.touchState.fire = false;
    });

    // Touch buttons with data-touch-dir="up|down|left|right|fire"
    const touchBtns = rootDoc.querySelectorAll('[data-touch-control]');
    touchBtns.forEach((btn) => {
      const action = btn.getAttribute('data-touch-control');
      const setActive = (val, e) => {
        if (e) e.preventDefault();
        if (this.callbacks.onUserGesture) this.callbacks.onUserGesture();
        if (action in this.touchState) {
          this.touchState[action] = val;
          btn.classList.toggle('active', val);
        }
      };

      btn.addEventListener('pointerdown', (e) => {
        btn.setPointerCapture(e.pointerId);
        setActive(true, e);
      });
      btn.addEventListener('pointerup', (e) => setActive(false, e));
      btn.addEventListener('pointercancel', (e) => setActive(false, e));
      btn.addEventListener('lostpointercapture', () => setActive(false));
    });
  }
}
