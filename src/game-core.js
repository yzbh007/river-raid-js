// Atari 2600 River Raid (1982, Carol Shaw / Activision)
// Direct JavaScript port of the original game logic, display kernel, collision latches, and TIA audio registers.

import {
  ROM_PAGE_FB,
  ROM_PAGE_FC,
  ROM_PAGE_FD,
  ROM_PAGE_FE,
  ROM_PAGE_FF,
  BANK_PTR_TAB,
  PAGE_FLAG_TAB,
  SHAPE_PTR_1A_TAB,
  SHAPE_PTR_1B_TAB,
  COLOR_PTR_TAB,
  SHAPE_POS_TAB,
  ANIMATE_ID_TAB,
  INIT_TAB,
  FUEL_TAB_0,
  FUEL_TAB_1,
  FUEL_TAB_2,
  FUEL_TAB_3,
  FUEL_TAB_4,
  ENABL_TAB,
  SCORE_TAB,
  ROAD_COLOR_TAB,
  VOLUME_TAB,
  ENEMY_ID_TAB,
  COLOR_TAB,
  readRomByte
} from './rom-data.js';

// Game Constants (from River Raid disassembly)
export const SEED_LO = 0x14;
export const SEED_HI = 0xA8;

export const BLACK = 0x00;
export const GREY = 0x06;
export const ORANGE = 0x2A;
export const YELLOW = 0x1C;
export const RED = 0x48;
export const BLUE = 0x84;
export const CYAN = 0xB0;
export const GREEN = 0xD2;
export const DARK_RED = RED - 0x06;       // 0x42
export const LIGHT_GREEN = GREEN + 0x08;  // 0xDA
export const BROWN = YELLOW - 0x0C;       // 0x10
export const LIGHT_GREY = GREY + 0x06;    // 0x0C
export const DARK_BLUE = BLUE - 0x04;     // 0x80

export const NUM_BLOCKS = 6;
export const SECTION_BLOCKS = 16;
export const BLOCK_PARTS = 2;
export const BLOCK_SIZE = 32;
export const NUM_LINES = 160;
export const STATUS_LINES = 39;
export const SCREEN_WIDTH = 160;
export const SCREEN_HEIGHT = NUM_LINES + STATUS_LINES; // 199 visible scanlines
export const MAX_LEVEL = 48;

export const DIGIT_H = 8;
export const JET_Y = 19;
export const MIN_MISSILE = JET_Y - 6;     // 13
export const MAX_MISSILE = NUM_LINES + 1; // 161
export const MISSILE_SPEED = 6;
export const ROAD_HEIGHT = 13;
export const INTRO_SCROLL = 48;
export const SWITCH_PAGE_ID = 9;

// Shape IDs
export const ID_EXPLOSION0 = 0;
export const ID_EXPLOSION1 = 1;
export const ID_EXPLOSION2 = 2;
export const ID_EXPLOSION3 = 3;
export const ID_PLANE = 4;
export const ID_HELI0 = 5;
export const ID_HELI1 = 6;
export const ID_SHIP = 7;
export const ID_BRIDGE = 8;
export const ID_HOUSE = 9;
export const ID_FUEL = 10;

// Flags for blockLst
export const PF1_PAGE_FLAG = 0x01;
export const PF2_PAGE_FLAG = 0x02;
export const PF_COLOR_FLAG = 0x04;
export const PATROL_FLAG = 0x10;
export const PF_COLLIDE_FLAG = 0x20;
export const ENEMY_MOVE_FLAG = 0x40;
export const PF_ROAD_FLAG = 0x80;

// Flags for State1Lst
export const DIRECTION_FLAG = 0x08;
export const FINE_MASK = 0xF0;
export const NUSIZ_MASK = 0x07;

// Flags for PF_State
export const ISLAND_FLAG = 0x80;
export const CHANGE_FLAG = 0x40;

// Joystick bits (active low in register, positioned in lower nibble of ZP joystick)
export const MOVE_RIGHT = 0x08;
export const MOVE_LEFT = 0x04;
export const MOVE_DOWN = 0x02;
export const MOVE_UP = 0x01;

// ENAxy values
export const DISABLE = 0x00;
export const ENABLE = 0x02;

// NUSIZx values
export const TWO_COPIES = 0x01;
export const THREE_COPIES = 0x03;
export const DOUBLE_SIZE = 0x05;
export const QUAD_SIZE = 0x07;

// SWCHB masks
export const BW_MASK = 0x08;

// ROM Low-Address Constants in Page $FB/$FC
export const PTR_ZERO = 0x00;
export const PTR_ONE = 0x08;
export const PTR_TWO = 0x10;
export const PTR_THREE = 0x18;
export const PTR_NINE = 0x48;
export const PTR_MAXOUT = 0x50;
export const PTR_SPACE = 0x58;
export const PTR_COPYRIGHT0 = 0x59;

export const PTR_JET_STRAIGHT_M1 = 0xBB; // <JetStraight - 1 ($FCBC - 1)
export const PTR_JET_MOVE_M1 = 0xCD;     // <JetMove - 1 ($FCCE - 1)
export const PTR_JET_EXPLODE_M1 = 0xDF;  // <JetExplode - 1 ($FCE0 - 1)

// Zero-Page RAM Addresses ($80..$FD)
export const ZP = {
  gameVariation: 0x80,
  gameDelay: 0x81,
  frameCnt: 0x82,
  random: 0x83,
  joystick: 0x84,
  SS_XOR: 0x85,
  SS_Mask: 0x86,
  dXSpeed: 0x87,
  prevPF1PatId: 0x88,
  PF_State: 0x89,
  sectionEnd: 0x8A,
  blockOffset: 0x8B,
  posYLo: 0x8C,
  bridgeExplode: 0x8D,
  blockLst: 0x8E,      // ..0x93 (6 bytes)
  XPos1Lst: 0x94,      // ..0x99 (6 bytes)
  State1Lst: 0x9A,     // ..0x9F (6 bytes)
  Shape1IdLst: 0xA0,   // ..0xA5 (6 bytes)
  PF1Lst: 0xA6,        // ..0xAB (6 bytes)
  PF2Lst: 0xAC,        // ..0xB1 (6 bytes)
  missileY: 0xB2,
  playerX: 0xB3,
  speedX: 0xB4,
  speedY: 0xB5,
  blockPart: 0xB6,
  fuelHi: 0xB7,
  fuelLo: 0xB8,
  sectionBlock: 0xB9,
  shapePtr0: 0xBA,     // ..0xBB (u16)
  PF1PatId: 0xBC,
  player1State: 0xBD,  // ..0xC1
  level: 0xBD,
  randomLoSave: 0xBE,
  randomHiSave: 0xBF,
  livesPtr: 0xC0,      // ..0xC1
  player2State: 0xC2,  // ..0xC5
  livesPtr2: 0xC5,
  gameMode: 0xC6,
  shapePtr1a: 0xC7,    // ..0xC8
  shapePtr1b: 0xC9,    // ..0xCA
  colorPtr: 0xCB,      // ..0xCC
  scorePtr1: 0xCD,     // ..0xD8 (12 bytes)
  PF1Ptr: 0xD9,        // ..0xDA
  PF2Ptr: 0xDB,        // ..0xDC
  scorePtr2: 0xDD,     // ..0xE7 (12 bytes; odd offsets reused as temporaries)
  blockNum: 0xDE,
  reflect0: 0xE0,
  hitEnemyIdx: 0xE2,
  PFCrashFlag: 0xE4,
  missileFlag: 0xE6,
  collidedEnemy: 0xE8,
  randomLo: 0xE9,
  randomHi: 0xEA,
  randomLoSave2: 0xEB,
  randomHiSave2: 0xEC,
  temp2: 0xED,
  roadBlock: 0xED,
  PFcolor: 0xEE,
  valleyWidth: 0xEE,
  playerColor: 0xEF,
  stateBKColor: 0xF0,
  statePFColor: 0xF1,
  temp: 0xF2,
  diffPF: 0xF2,
  zero1: 0xF3,
  player: 0xF4,
  missileX: 0xF5,
  zero2: 0xF6,
  SS_Delay: 0xF7,
  sound0Id: 0xF8,
  sound0Cnt: 0xF9,
  bridgeSound: 0xFA,
  missileSound: 0xFB,
  temp3: 0xFC,
  blockLine: 0xFC,
  maxId: 0xFC,
  lineNum: 0xFD
};

/**
 * Compute Atari 2600 coarse and fine horizontal positioning values ($FDD8 CalcPosX).
 * @param {number} xPos 8-bit X coordinate (0..159)
 * @returns {{ coarse: number, fine: number, temp2: number }}
 */
export function calcPosX(xPos) {
  const y0 = (xPos + 1) & 0xFF;
  const temp2 = y0 & 0x0F;
  let y = y0 >>> 4;
  let a = y + temp2;
  if (a >= 0x0F) {
    a = (a - 0x0F) & 0xFF;
    y = (y + 1) & 0xFF;
  }
  const fine = ((a ^ 0x07) << 4) & 0xF0;
  return { coarse: y, fine, temp2 };
}

/**
 * Decode River Raid coarse (XPos1Lst) and fine (State1Lst) values back into pixel X coordinate.
 * Inverse of CalcPosX: 15 * coarse + ((fine >>> 4) ^ 7) - 1.
 */
export function decodePosX(coarse, stateByte) {
  const rem = ((stateByte >>> 4) & 0x0F) ^ 0x07;
  return 15 * (coarse & 0xFF) + rem - 1;
}

/**
 * Helper to test if a player sprite (GRP0 or GRP1) has an active pixel at screen column x (0..159)
 */
function testPlayerPixel(x, spriteX, pattern, nusiz, reflect) {
  if (pattern === 0) return false;
  const mode = nusiz & 0x07;
  let scale = 1;
  let copies = 1;
  let spacing = 0;
  let offset = 0;

  if (mode === TWO_COPIES) {
    copies = 2;
    spacing = 16;
  } else if (mode === 0x02) {
    copies = 2;
    spacing = 32;
  } else if (mode === THREE_COPIES) {
    copies = 3;
    spacing = 16;
  } else if (mode === 0x04) {
    copies = 2;
    spacing = 64;
  } else if (mode === DOUBLE_SIZE) {
    scale = 2;
  } else if (mode === 0x06) {
    copies = 3;
    spacing = 32;
  } else if (mode === QUAD_SIZE) {
    scale = 4;
    // Real TIA hardware delays QUAD_SIZE player output by +1 color clock (aligns bridge x=63 -> 64..95)
    offset = 1;
  }

  const width = 8 * scale;
  const isReflected = (reflect & 0x08) !== 0;

  for (let c = 0; c < copies; c++) {
    const startX = spriteX + offset + c * spacing;
    // Handle wrap-around or negative startX (-1 when wrapping)
    const relX = x - startX;
    if (relX >= 0 && relX < width) {
      const bitIndex = Math.floor(relX / scale);
      const mask = isReflected ? (1 << bitIndex) : (0x80 >>> bitIndex);
      if ((pattern & mask) !== 0) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Test if Playfield has an active pixel at screen column x (0..159) given PF0, PF1, PF2 and reflect=1
 */
function testPlayfieldPixel(x, pf0, pf1, pf2) {
  let pfCol = x >>> 2; // 0..39
  if (pfCol >= 20) {
    pfCol = 39 - pfCol; // CTRLPF bit 0 (REF) = 1 throughout River Raid
  }
  if (pfCol < 4) {
    return ((pf0 >>> (4 + pfCol)) & 1) !== 0;
  } else if (pfCol < 12) {
    return ((pf1 >>> (11 - pfCol)) & 1) !== 0;
  } else {
    return ((pf2 >>> (pfCol - 12)) & 1) !== 0;
  }
}

export class RiverRaidGame {
  constructor() {
    // Full 256-byte zero-page view ($00..$FF) so $80..$FF indices match assembly addresses directly
    this.ram = new Uint8Array(256);

    // Framebuffer: 160 x 199 TIA color indices (even values 0x00..0xFE)
    this.frameBuffer = new Uint8Array(SCREEN_WIDTH * SCREEN_HEIGHT);

    // Console switches & controller inputs
    this.inputState = {
      p0Up: false,
      p0Down: false,
      p0Left: false,
      p0Right: false,
      p0Fire: false,
      p1Up: false,
      p1Down: false,
      p1Left: false,
      p1Right: false,
      p1Fire: false,
      reset: false,
      select: false,
      colorMode: true,     // SWCHB bit 3: true = Color, false = B&W
      p0ProDifficulty: false, // SWCHB bit 6: false = B (guided missiles), true = A (straight missiles)
      p1ProDifficulty: false  // SWCHB bit 7: false = B (guided missiles), true = A (straight missiles)
    };

    // Simulated TIA state used by River Raid's kernel and sound routines
    this.tia = {
      nusiz0: 0,
      nusiz1: 0,
      colup0: 0,
      colup1: 0,
      colupf: 0,
      colubk: 0,
      ctrlpf: 0,
      refp0: 0,
      refp1: 0,
      pf0: 0,
      pf1: 0,
      pf2: 0,
      grp0: 0,
      grp1New: 0,
      grp1Old: 0,
      enam0: 0,
      enabl: 0,
      vdelp0: 0,
      vdelp1: 0,
      hmp0: 0,
      hmp1: 0,
      hmm0: 0,
      hmbl: 0,
      posP0: 0,
      posP1: 0,
      posM0: 0,
      posBL: 0,
      // Collision latches (bit 7 = 0x80 when collision occurred since last CXCLR)
      cxm0p: 0,
      cxp0fb: 0,
      cxp1fb: 0,
      cxm0fb: 0,
      cxppmm: 0,
      // Audio registers
      audc0: 0,
      audc1: 0,
      audf0: 0,
      audf1: 0,
      audv0: 0,
      audv1: 0
    };

    this.frameCountTotal = 0;
    this.startingLives = 3; // 3 (Original Atari 2600) or 30 (30-Lives Mode)
    this.extraLivesPool = [0, 0];
    this.powerOn();
  }

  /**
   * Configure 3-lives (original) or 30-lives mode.
   * If a game is currently active or waiting at intro scroll, also updates current player's lives.
   */
  setStartingLives(count) {
    this.startingLives = count === 30 ? 30 : 3;
    const p = this.ram[ZP.player] & 1;
    const gm = this.ram[ZP.gameMode];
    if (gm !== 0xFF) {
      if (this.startingLives === 30) {
        this.ram[ZP.livesPtr] = PTR_NINE;
        this.extraLivesPool[p] = 21; // 9 displayed + 21 pool = 30 total
      } else {
        this.extraLivesPool[0] = 0;
        this.extraLivesPool[1] = 0;
        if (this.ram[ZP.livesPtr] > PTR_THREE && this.ram[ZP.livesPtr] <= PTR_NINE) {
          this.ram[ZP.livesPtr] = PTR_THREE;
        }
      }
    }
  }

  /**
   * Cold start ($F000 START: LDX #0 -> Reset)
   */
  powerOn() {
    this.frameCountTotal = 0;
    this.executeReset(0x00);
  }

  /**
   * Warm reset (equivalent to pressing Reset switch, or cold start when startX == 0)
   * @param {number} startX 0x00 at power-on, 0xF7 when Reset switch is pressed ($F82A)
   */
  executeReset(startX = 0x00) {
    // .loopClear: STA $00,X; TXS; INX; BNE .loopClear
    let x = startX & 0xFF;
    do {
      this.ram[x] = 0;
      if (x < 0x80) {
        // Also clear TIA registers if cold reset
        this.tia.audv0 = 0;
        this.tia.audv1 = 0;
      }
      x = (x + 1) & 0xFF;
    } while (x !== 0);

    // JSR SetScorePtrs (with A = 0)
    this.setScorePtrs(0);

    // LDA #>Zero ($FB); LDX #11; JSR SetScorePtr1
    this.setScorePtr1(0xFB, 11);

    // LDX #colorPtr+1-PF1Lst (38); JSR GameInit
    this.gameInit(38);
    this.extraLivesPool[0] = 0;
    this.extraLivesPool[1] = 0;

    // LDA random; BNE MainLoop
    if (this.ram[ZP.random] === 0) {
      // INC random; STA livesPtr (= 0!); LDA #<One; STA scorePtr1+10
      this.ram[ZP.random] = (this.ram[ZP.random] + 1) & 0xFF;
      this.ram[ZP.livesPtr] = 0;
      this.ram[ZP.scorePtr1 + 10] = PTR_ONE;
    }
  }

  /**
   * Read SWCHA ($0280) byte from inputState (active low)
   */
  readSWCHA() {
    let swcha = 0xFF;
    if (this.inputState.p0Right) swcha &= ~0x80;
    if (this.inputState.p0Left) swcha &= ~0x40;
    if (this.inputState.p0Down) swcha &= ~0x20;
    if (this.inputState.p0Up) swcha &= ~0x10;
    if (this.inputState.p1Right) swcha &= ~0x08;
    if (this.inputState.p1Left) swcha &= ~0x04;
    if (this.inputState.p1Down) swcha &= ~0x02;
    if (this.inputState.p1Up) swcha &= ~0x01;
    return swcha;
  }

  /**
   * Read SWCHB ($0282) console switches byte from inputState
   */
  readSWCHB() {
    let swchb = 0x3F; // bits 0 (Reset), 1 (Select), 3 (Color) active high when not pressed
    if (this.inputState.reset) swchb &= ~0x01;
    if (this.inputState.select) swchb &= ~0x02;
    if (!this.inputState.colorMode) swchb &= ~BW_MASK;
    if (this.inputState.p0ProDifficulty) swchb |= 0x40;
    if (this.inputState.p1ProDifficulty) swchb |= 0x80;
    return swchb;
  }

  /**
   * Read INPT4/INPT5 fire button (bit 7 = 0 when pressed, 0x80 when released)
   */
  readINPT4(playerIdx) {
    const pressed = playerIdx === 0 ? this.inputState.p0Fire : this.inputState.p1Fire;
    return pressed ? 0x00 : 0x80;
  }

  /**
   * $FF0C SetScorePtrs
   */
  setScorePtrs(a) {
    this.ram[ZP.scorePtr1 + 10] = a & 0xFF;
    this.ram[ZP.scorePtr2 + 10] = a & 0xFF;
    for (let x = 8; x >= 0; x -= 2) {
      this.ram[ZP.scorePtr2 + x] = PTR_SPACE;
    }
    this.setScorePtr1(PTR_SPACE, 8);
  }

  /**
   * $FF1C SetScorePtr1
   */
  setScorePtr1(a, startX) {
    const val = a & 0xFF;
    for (let x = startX; x >= 0; x -= 2) {
      this.ram[ZP.scorePtr1 + x] = val;
    }
  }

  /**
   * $FA8F GameInit
   * @param {number} count 38 on full reset, 22 on player init
   */
  gameInit(count) {
    for (let x = count; x >= 0; x--) {
      this.ram[ZP.PF1Lst + x] = INIT_TAB[x];
    }
    for (let x = 30; x >= 0; x--) {
      this.ram[ZP.dXSpeed + x] = 0;
    }
    const y = (this.ram[ZP.level] & 1) !== 0
      ? (PF1_PAGE_FLAG | PF_COLOR_FLAG)
      : PF1_PAGE_FLAG;
    for (let x = NUM_BLOCKS - 1; x >= 0; x--) {
      this.ram[ZP.blockLst + x] = y;
    }
  }

  /**
   * $FBD5 SetPFxPtr
   */
  setPFxPtr(x) {
    const idx = x & 0xFF;
    this.ram[ZP.PF1Ptr] = this.ram[ZP.PF1Lst + idx];
    this.ram[ZP.PF1Ptr + 1] = (this.ram[ZP.blockLst + idx] & PF1_PAGE_FLAG) | 0xFC;

    this.ram[ZP.PF2Ptr] = this.ram[ZP.PF2Lst + idx];
    this.ram[ZP.PF2Ptr + 1] = ((this.ram[ZP.blockLst + idx] >>> 1) & (PF2_PAGE_FLAG >>> 1)) | 0xFC;
  }

  /**
   * $FAC6 NextRandom16: 16-bit LFSR used for procedural river & enemy generation
   */
  nextRandom16() {
    const hi = this.ram[ZP.randomHi];
    const lo = this.ram[ZP.randomLo];
    // LDA randomHi; ASL; ASL; ASL; EOR randomHi; ASL -> bit 7 goes into Carry
    const carryIn = (((hi << 3) ^ hi) & 0x80) !== 0 ? 1 : 0;
    const carryMid = (lo & 0x80) !== 0 ? 1 : 0;
    this.ram[ZP.randomLo] = ((lo << 1) | carryIn) & 0xFF;
    this.ram[ZP.randomHi] = ((hi << 1) | carryMid) & 0xFF;
  }

  /**
   * $FAD3 SaveSection: advances level (capped at 47->48 loop) and saves RNG checkpoint
   */
  saveSection() {
    let x = this.ram[ZP.level];
    if (x >= MAX_LEVEL) {
      x = MAX_LEVEL - 2; // 46, incremented to 47 below
    }
    this.ram[ZP.randomLoSave2] = this.ram[ZP.randomLoSave];
    this.ram[ZP.randomHiSave2] = this.ram[ZP.randomHiSave];
    this.ram[ZP.randomLoSave] = this.ram[ZP.randomLo];
    this.ram[ZP.randomHiSave] = this.ram[ZP.randomHi];
    x = (x + 1) & 0xFF;
    this.ram[ZP.level] = x;
  }

  /**
   * $FF00 GetPageFlag
   */
  getPageFlag(x) {
    if (x === 0) return 0;
    return x < SWITCH_PAGE_ID ? 1 : 0;
  }

  /**
   * $FAB1 LoadPFPattern
   */
  loadPFPattern(a, x) {
    let pageBits = a & 0xFF;
    if ((this.ram[ZP.PF_State] & ISLAND_FLAG) !== 0) {
      pageBits = PAGE_FLAG_TAB[pageBits];
    }
    this.ram[ZP.blockLst + 5] = (this.ram[ZP.blockLst + 5] | pageBits) & 0xFF;
    const pat = (BANK_PTR_TAB[x] + this.ram[ZP.diffPF]) & 0xFF;
    this.ram[ZP.PF2Lst + 5] = pat;
    return pat;
  }

  /**
   * $FF5C LooseJet
   */
  looseJet(a, y) {
    this.ram[ZP.sound0Cnt] = y & 0xFF;
    this.ram[ZP.sound0Id] = a & 0xFF;
    const colorDiff = (this.ram[ZP.blockLst] ^ this.ram[ZP.blockLst + 5]) & PF_COLOR_FLAG;
    if (colorDiff !== 0) {
      if (this.ram[ZP.sectionEnd] !== 0) {
        if ((this.ram[ZP.blockLst + 5] & PF_ROAD_FLAG) !== 0) {
          this.saveSection();
        }
      } else {
        if ((this.ram[ZP.blockLst + 5] & PF_ROAD_FLAG) === 0) {
          // Restart level
          let x = (this.ram[ZP.level] - 1) & 0xFF;
          if (x === MAX_LEVEL - 2) {
            x = MAX_LEVEL;
          }
          this.ram[ZP.level] = x;
          this.ram[ZP.randomLoSave] = this.ram[ZP.randomLoSave2];
          this.ram[ZP.randomHiSave] = this.ram[ZP.randomHiSave2];
        }
      }
    }
    this.ram[ZP.shapePtr0] = PTR_JET_EXPLODE_M1;
    this.ram[ZP.gameMode] = PTR_JET_EXPLODE_M1;
    this.ram[ZP.missileY] = NUM_LINES + 20;
  }

  /**
   * $FF97 FinishGame
   */
  finishGame() {
    this.ram[ZP.frameCnt] = 0xFF;
    this.ram[ZP.gameMode] = 0xFF;
    this.ram[ZP.missileY] = NUM_LINES + 20;
  }

  /**
   * $FFD3 SwapPlayers
   */
  swapPlayers() {
    const gv = this.ram[ZP.gameVariation];
    if (gv === 0) return;
    this.ram[ZP.player] = (gv ^ this.ram[ZP.player]) & 0xFF;

    for (let x = 3; x >= 0; x--) {
      const a = this.ram[ZP.player1State + x];
      const y = this.ram[ZP.player2State + x];
      this.ram[ZP.player2State + x] = a;
      this.ram[ZP.player1State + x] = y;
    }

    for (let x = 10; x >= 0; x -= 2) {
      const a = this.ram[ZP.scorePtr1 + x];
      const y = this.ram[ZP.scorePtr2 + x];
      this.ram[ZP.scorePtr2 + x] = a;
      this.ram[ZP.scorePtr1 + x] = y;
    }
  }

  /**
   * Clear TIA collision latches (STA CXCLR)
   */
  cxClear() {
    this.tia.cxm0p = 0;
    this.tia.cxp0fb = 0;
    this.tia.cxp1fb = 0;
    this.tia.cxm0fb = 0;
    this.tia.cxppmm = 0;
  }

  /**
   * Clear TIA horizontal motion registers (STA HMCLR)
   */
  hmClear() {
    this.tia.hmp0 = 0;
    this.tia.hmp1 = 0;
    this.tia.hmm0 = 0;
    this.tia.hmbl = 0;
  }

  /**
   * Write GRP0 with VDELP1 side effect (copies grp1New -> grp1Old)
   */
  writeGRP0(val) {
    this.tia.grp0 = val & 0xFF;
    if (this.tia.vdelp1) {
      this.tia.grp1Old = this.tia.grp1New;
    }
  }

  /**
   * Write GRP1
   */
  writeGRP1(val) {
    this.tia.grp1New = val & 0xFF;
    if (!this.tia.vdelp1) {
      this.tia.grp1Old = this.tia.grp1New;
    }
  }

  /**
   * Read 16-bit pointer from ZP and dereference ROM ($FB00..$FFFF) with index Y
   */
  readRomIndirectY(zpAddr, y) {
    const base = this.ram[zpAddr] | (this.ram[zpAddr + 1] << 8);
    return readRomByte((base + (y & 0xFF)) & 0xFFFF);
  }

  /**
   * Render a single kernel scanline (0..159) into frameBuffer and update TIA collision latches
   */
  renderKernelScanline(scanlineIdx) {
    const rowOffset = scanlineIdx * SCREEN_WIDTH;
    const colubk = this.tia.colubk;
    const colupf = this.tia.colupf;
    const colup1 = this.tia.colup1;
    const colup0 = this.tia.colup0;

    const pf0 = this.tia.pf0;
    const pf1 = this.tia.pf1;
    const pf2 = this.tia.pf2;

    const grp0 = this.tia.grp0;
    const grp1 = this.tia.grp1Old;
    const enam0 = (this.tia.enam0 & ENABLE) !== 0;

    const posP0 = this.tia.posP0;
    const posP1 = this.tia.posP1;
    const posM0 = this.tia.posM0;

    const nusiz0 = this.tia.nusiz0;
    const nusiz1 = this.tia.nusiz1;
    const refp0 = this.tia.refp0;
    const refp1 = this.tia.refp1;

    for (let x = 0; x < SCREEN_WIDTH; x++) {
      const pfBit = testPlayfieldPixel(x, pf0, pf1, pf2);
      const p1Bit = grp1 !== 0 && testPlayerPixel(x, posP1, grp1, nusiz1, refp1);
      const p0Bit = grp0 !== 0 && testPlayerPixel(x, posP0, grp0, nusiz0, refp0);
      const m0Bit = enam0 && x === posM0;

      // Update hardware collision latches (on Atari 2600, HMOVE blank at x=0..7 blanks video output
      // and prevents collisions inside the 8-pixel HMOVE comb)
      if (x >= 8) {
        if (m0Bit && p1Bit) this.tia.cxm0p = 0x80;
        if (p0Bit && pfBit) this.tia.cxp0fb = 0x80;
        if (p1Bit && pfBit) this.tia.cxp1fb = 0x80;
        if (m0Bit && pfBit) this.tia.cxm0fb = 0x80;
        if (p0Bit && p1Bit) this.tia.cxppmm = 0x80;
      }

      // Priority: HMOVE comb (x < 8) -> P0/M0 -> P1 -> PF -> BK
      if (x < 8) {
        this.frameBuffer[rowOffset + x] = BLACK;
      } else if (p0Bit || m0Bit) {
        this.frameBuffer[rowOffset + x] = colup0;
      } else if (p1Bit) {
        this.frameBuffer[rowOffset + x] = colup1;
      } else if (pfBit) {
        this.frameBuffer[rowOffset + x] = colupf;
      } else {
        this.frameBuffer[rowOffset + x] = colubk;
      }
    }
  }

  /**
   * Check per-block collision latches at new block line 7 ($F2E0..$F2F8)
   */
  checkBlockCollisionsLine7(xBlock) {
    if (this.tia.cxm0p & 0x80) {
      this.ram[ZP.hitEnemyIdx] = xBlock & 0xFF;
    }
    if (this.tia.cxp0fb & 0x80) {
      this.ram[ZP.PFCrashFlag] = xBlock & 0xFF;
    }
    if (this.tia.cxm0fb & 0x80) {
      this.ram[ZP.missileFlag] = xBlock & 0xFF;
    }
    if (this.tia.cxppmm & 0x80) {
      this.ram[ZP.collidedEnemy] = xBlock & 0xFF;
    }
  }

  /**
   * Check enemy-playfield collision latch at new block line 8 ($F315..$F320)
   */
  checkBlockCollisionsLine8(xBlock) {
    if ((this.tia.cxp1fb & 0x80) !== 0 && xBlock >= 0 && xBlock < NUM_BLOCKS) {
      this.ram[ZP.blockLst + xBlock] |= PF_COLLIDE_FLAG;
    }
    this.cxClear();
  }

  /**
   * Execute MainLoop setup ($F027..$F139) and 160-scanline DisplayKernel ($F13A..$F34F)
   */
  runMainLoopAndKernel() {
    const swchb = this.readSWCHB();

    // Position ball for fuel display: A = (fuelHi >>> 3) + 69
    const fuelBallA = ((this.ram[ZP.fuelHi] >>> 3) + 69) & 0xFF;
    calcPosX(fuelBallA); // sets temp2 ($ED) as side effect
    this.ram[ZP.temp2] = ((fuelBallA + 1) & 0x0F);
    // TIA RESBL lands 1 clock left of RESP0 for same SetPosX value
    this.tia.posBL = fuelBallA - 1;

    // Set all color registers (and NUSIZ1 = 0)
    const ssXor = this.ram[ZP.SS_XOR];
    const ssMask = this.ram[ZP.SS_Mask];
    let a = 0;
    for (let x = 5; x >= 0; x--) {
      a = (COLOR_TAB[x] ^ ssXor) & ssMask;
      this.ram[ZP.PFcolor + x] = a;
    }
    this.tia.nusiz1 = this.ram[ZP.PFcolor + 0];
    this.tia.colup0 = this.ram[ZP.playerColor];
    this.tia.colup1 = this.ram[ZP.stateBKColor];
    this.tia.colupf = this.ram[ZP.statePFColor];
    this.tia.colubk = this.ram[ZP.temp];
    this.tia.ctrlpf = this.ram[ZP.zero1];

    // Player 2 color check ($F049..$F058)
    const yZero = a; // 0
    if (this.ram[ZP.scorePtr1 + 10] !== PTR_TWO) {
      if ((swchb & 0x01) !== 0) {
        if (this.ram[ZP.player] !== 0) {
          this.ram[ZP.playerColor] = yZero;
          this.tia.colup0 = yZero;
        }
      }
    }

    // Flicker background when bridge explodes ($F059..$F067)
    const be = this.ram[ZP.bridgeExplode];
    if (be !== 0) {
      this.ram[ZP.bridgeExplode] = (be - 1) & 0xFF;
      if ((be & 1) !== 0) {
        this.tia.colubk = DARK_RED & ssMask;
      }
    }

    // Position player jet ($F068..$F07B)
    this.ram[ZP.temp] = 0;
    this.tia.nusiz0 = 0;
    let p0Y = this.ram[ZP.playerX];
    const ref0 = this.ram[ZP.reflect0];
    this.tia.refp0 = ref0;
    if (ref0 !== 0) {
      p0Y = (p0Y + 1) & 0xFF;
    }
    this.ram[ZP.temp2] = (p0Y + 1) & 0x0F;
    this.tia.posP0 = p0Y;

    this.tia.ctrlpf = 1; // reflect playfield
    this.tia.vdelp1 = 1; // vertical delay for player 1

    // Top enemy object ($F080..$F08C)
    const topState = this.ram[ZP.State1Lst + NUM_BLOCKS - 1];
    this.tia.nusiz1 = topState & NUSIZ_MASK;
    this.tia.refp1 = topState & DIRECTION_FLAG;
    this.tia.posP1 = decodePosX(this.ram[ZP.XPos1Lst + NUM_BLOCKS - 1], topState);

    // Position missile ($F08D..$F095)
    const mX = this.ram[ZP.missileX];
    this.ram[ZP.temp2] = (mX + 1) & 0x0F;
    this.tia.posM0 = mX - 1;
    this.tia.pf0 = 0xFF;

    // Clear collision variables ($F098..$F09F) to $FF
    this.ram[ZP.hitEnemyIdx] = 0xFF;
    this.ram[ZP.PFCrashFlag] = 0xFF;
    this.ram[ZP.missileFlag] = 0xFF;
    this.ram[ZP.collidedEnemy] = 0xFF;

    // Set variables for top block ($F0A0..$F0B9)
    let x = NUM_BLOCKS - 1;
    this.setPFxPtr(x);
    const blkOff = this.ram[ZP.blockOffset];
    if (blkOff < 3) {
      x--;
    }
    this.ram[ZP.blockNum] = x;

    const topShapeId = this.ram[ZP.Shape1IdLst + x];
    this.ram[ZP.shapePtr1a] = SHAPE_PTR_1A_TAB[topShapeId];
    this.ram[ZP.shapePtr1b] = SHAPE_PTR_1B_TAB[topShapeId];
    this.ram[ZP.colorPtr] = COLOR_PTR_TAB[topShapeId];

    this.cxClear();
    this.hmClear();

    // Calculate offset into first block ($F0BE..$F0D9)
    let entryA = (blkOff - 1) & 0x1F;
    this.ram[ZP.blockLine] = entryA >>> 1;
    if (entryA >= 26) {
      entryA = (entryA - 22) & 0xFF;
    } else if (entryA >= 4) {
      entryA = (entryA & 0x01) | 0x02;
    }
    const entryPoint = entryA; // 0..9

    // Prepare graphics for first line of kernel ($F0E2..$F12D)
    const yHalf = blkOff >>> 1;
    const shapeByte = (blkOff & 1) === 0
      ? this.readRomIndirectY(ZP.shapePtr1a, yHalf)
      : this.readRomIndirectY(ZP.shapePtr1b, yHalf);

    if (blkOff >= 3 && blkOff < 26) {
      this.writeGRP1(shapeByte);
      this.writeGRP0(0);
    }

    this.tia.pf1 = this.readRomIndirectY(ZP.PF1Ptr, yHalf);
    this.tia.pf2 = this.readRomIndirectY(ZP.PF2Ptr, yHalf);
    this.tia.colup1 = (this.readRomIndirectY(ZP.colorPtr, yHalf) ^ ssXor) & ssMask;

    const bNum = this.ram[ZP.blockNum];
    const blkFlags = this.ram[ZP.blockLst + bNum];
    this.ram[ZP.roadBlock] = blkFlags;

    let pfCol = (((blkFlags & PF_COLOR_FLAG) | GREEN) ^ ssXor) & ssMask;
    this.ram[ZP.PFcolor] = pfCol;

    if ((this.ram[ZP.blockLst + NUM_BLOCKS - 1] & PF_ROAD_FLAG) !== 0 && yHalf < ROAD_HEIGHT) {
      pfCol = (ROAD_COLOR_TAB[yHalf] ^ ssXor) & ssMask;
    }
    this.tia.colupf = pfCol;
    this.ram[ZP.lineNum] = NUM_LINES;

    // Run the 160-scanline DisplayKernel state machine starting at JmpPoint[entryPoint]
    this.executeKernelStateMachine(entryPoint);
  }

  /**
   * Exact state machine for DisplayKernel ($F13A..$F34F)
   */
  executeKernelStateMachine(entryPoint) {
    const ssXor = this.ram[ZP.SS_XOR];
    const ssMask = this.ram[ZP.SS_Mask];

    let scanline = 0;
    const flushScanline = () => {
      if (scanline < NUM_LINES) {
        this.renderKernelScanline(scanline);
        scanline++;
      }
    };

    // Helper for missile enable check: TYA; (SEC); SBC missileY; AND #$F8
    const calcMissileEnable = (yVal) => {
      const diff = (yVal - this.ram[ZP.missileY]) & 0xFF;
      return (diff & 0xF8) === 0 ? ENABLE : 0;
    };

    let state = `JMP_${entryPoint}`;
    let regA = 0;
    let regX = this.ram[ZP.blockNum];
    let regY = NUM_LINES;
    let carry = false;

    while (state !== 'EXIT') {
      switch (state) {
        case 'JMP_2': {
          // JmpPoint2 ($F13A): INC lineNum; LDY blockLine; BPL enterKernel2
          this.ram[ZP.lineNum] = (this.ram[ZP.lineNum] + 1) & 0xFF;
          regY = this.ram[ZP.blockLine];
          state = 'ENTER_KERNEL_2';
          break;
        }

        case 'JMP_3': {
          // JmpPoint3 ($F152): JSR Wait12; NOP -> falls into .loopKernel with Y = lineNum (160)
          state = 'LOOP_KERNEL';
          break;
        }

        case 'LOOP_KERNEL': {
          // .loopKernel ($F156): runs during even line, preparing odd line
          if (regY < JET_Y) {
            regX = this.readRomIndirectY(ZP.shapePtr0, regY);
          } else {
            regX = 0;
          }
          regY = this.ram[ZP.blockLine];
          if ((this.ram[ZP.roadBlock] & 0x80) !== 0) {
            regA = (ROAD_COLOR_TAB[regY] ^ ssXor) & ssMask;
          } else {
            regA = this.ram[ZP.PFcolor] & ssMask;
          }
          this.ram[ZP.temp] = regA;
          this.writeGRP1(this.readRomIndirectY(ZP.shapePtr1b, regY));
          // Finish current even scanline before PF1/HMOVE/GRP0 take effect on the odd line
          flushScanline();

          this.tia.pf1 = this.readRomIndirectY(ZP.PF1Ptr, regY);
          // Odd line starts here ($F176)
          this.writeGRP0(regX);
          this.tia.colupf = this.ram[ZP.temp];
          this.tia.colup1 = (this.readRomIndirectY(ZP.colorPtr, regY) ^ ssXor) & ssMask;
          this.tia.pf2 = this.readRomIndirectY(ZP.PF2Ptr, regY);
          state = 'ENTER_KERNEL_2';
          break;
        }

        case 'ENTER_KERNEL_2': {
          // enterKernel2 ($F189): second half of odd line
          this.writeGRP1(this.readRomIndirectY(ZP.shapePtr1a, regY));
          regY = (this.ram[ZP.lineNum] - 1) & 0xFF;
          if (regY === 0) {
            flushScanline();
            state = 'EXIT';
            break;
          }
          if (regY < JET_Y) {
            // .doJet0a ($F149)
            regX = this.readRomIndirectY(ZP.shapePtr0, regY);
            regA = 0;
          } else {
            regA = calcMissileEnable(regY);
            regX = 0;
          }
          regY = (regY - 1) & 0xFF;
          this.ram[ZP.lineNum] = regY;
          // STA WSYNC ($F1A4) ends the odd scanline
          flushScanline();

          // Even line starts here ($F1A6)
          this.tia.enam0 = regA;
          this.writeGRP0(regX);
          if (regY === 0) {
            flushScanline();
            state = 'EXIT';
            break;
          }
          this.ram[ZP.blockLine] = (this.ram[ZP.blockLine] - 1) & 0xFF;
          if (this.ram[ZP.blockLine] !== 0) {
            state = 'LOOP_KERNEL';
          } else {
            // Fall through to new block, line 1 ($F1B2): DEC blockNum
            this.ram[ZP.blockNum] = (this.ram[ZP.blockNum] - 1) & 0xFF;
            state = 'JMP_1';
          }
          break;
        }

        case 'JMP_1': {
          // JmpPoint1 ($F1B4): new block, line 1
          regX = this.ram[ZP.blockNum];
          if ((regX & 0x80) !== 0) {
            // LF202: INX; BEQ LF1CE -> regX becomes 0
            regX = 0;
          } else {
            regA = this.ram[ZP.blockLst + regX];
            this.ram[ZP.roadBlock] = regA;
            regA = (((regA & PF_COLOR_FLAG) | GREEN) ^ ssXor) & ssMask;
            this.ram[ZP.PFcolor] = regA;
            regX = this.ram[ZP.Shape1IdLst + regX];
            this.ram[ZP.shapePtr1a] = SHAPE_PTR_1A_TAB[regX];
          }
          // LF1CE ($F1CE)
          regA = 0;
          this.writeGRP1(0);
          carry = regY >= JET_Y;
          // STA WSYNC ($F1D4)
          flushScanline();

          // new block, line 2 ($F1D6)
          if (!carry) {
            regA = this.readRomIndirectY(ZP.shapePtr0, regY);
          }
          this.writeGRP0(regA);
          this.tia.pf1 = this.readRomIndirectY(ZP.PF1Ptr, 0);
          this.tia.pf2 = this.readRomIndirectY(ZP.PF2Ptr, 0);
          regY = (this.ram[ZP.lineNum] - 1) & 0xFF;
          if (regY === 0) {
            flushScanline();
            state = 'EXIT';
            break;
          }
          this.ram[ZP.shapePtr1b] = SHAPE_PTR_1B_TAB[regX];
          this.ram[ZP.colorPtr] = COLOR_PTR_TAB[regX];
          state = 'JMP_0';
          break;
        }

        case 'JMP_0': {
          // JmpPoint0 ($F1F7): second half of new block, line 2
          if (regY < JET_Y) {
            regX = this.readRomIndirectY(ZP.shapePtr0, regY);
            regA = DISABLE;
          } else {
            regA = calcMissileEnable(regY);
            regX = 0;
          }
          // STA WSYNC ($F214)
          flushScanline();

          // new block, line 3 ($F216)
          this.tia.enam0 = regA;
          this.writeGRP0(regX);
          regY = (regY - 1) & 0xFF;
          this.ram[ZP.lineNum] = regY;
          if (regY === 0) {
            flushScanline();
            state = 'EXIT';
            break;
          }
          regX = this.ram[ZP.blockNum];
          state = 'ENTER_KERNEL_9';
          break;
        }

        case 'JMP_9': {
          // JmpPoint9 ($F205): NOP; SEC; BCS .enterKernel9
          regX = this.ram[ZP.blockNum];
          state = 'ENTER_KERNEL_9';
          break;
        }

        case 'ENTER_KERNEL_9': {
          // .enterKernel9 ($F223): JSR SetPFxPtr; LDA PFcolor; CPY #JET_Y; NOP (full 76-cycle line 3)
          this.setPFxPtr(regX);
          regA = this.ram[ZP.PFcolor];
          carry = regY >= JET_Y;
          flushScanline();

          // new block, line 4 ($F22F)
          this.tia.colupf = regA;
          if (!carry) {
            this.writeGRP0(this.readRomIndirectY(ZP.shapePtr0, regY));
          }
          this.tia.pf1 = this.readRomIndirectY(ZP.PF1Ptr, SECTION_BLOCKS - 1);
          this.tia.pf2 = this.readRomIndirectY(ZP.PF2Ptr, SECTION_BLOCKS - 1);
          this.ram[ZP.lineNum] = (this.ram[ZP.lineNum] - 1) & 0xFF;
          if (this.ram[ZP.lineNum] === 0) {
            flushScanline();
            state = 'EXIT';
            break;
          }
          state = 'JMP_8';
          break;
        }

        case 'JMP_8': {
          // JmpPoint8 ($F243): second half of new block, line 4
          this.ram[ZP.temp] = this.ram[ZP.State1Lst + regX];
          regY = this.ram[ZP.lineNum];
          if (regY < JET_Y) {
            // .skipJet4 ($F281)
            regY = this.readRomIndirectY(ZP.shapePtr0, regY);
            regA = 0;
          } else {
            regA = calcMissileEnable(regY);
            regY = 0;
          }
          // STA WSYNC ($F258)
          flushScanline();

          // new block, line 5 ($F25A)
          this.tia.enam0 = regA;
          this.writeGRP0(regY);
          // Coarse position P1 for blockNum
          const bIdx = this.ram[ZP.blockNum];
          this.tia.posP1 = decodePosX(this.ram[ZP.XPos1Lst + bIdx], this.ram[ZP.State1Lst + bIdx]);
          this.ram[ZP.lineNum] = (this.ram[ZP.lineNum] - 1) & 0xFF;
          regY = this.ram[ZP.lineNum];
          if (regY === 0) {
            flushScanline();
            state = 'EXIT';
            break;
          }
          state = 'JMP_7';
          break;
        }

        case 'JMP_7': {
          // JmpPoint7 ($F296): STA WSYNC ends new block, line 5
          flushScanline();

          // new block, line 6 ($F298)
          if (regY < JET_Y) {
            this.writeGRP0(this.readRomIndirectY(ZP.shapePtr0, regY));
          }
          this.tia.pf1 = this.readRomIndirectY(ZP.PF1Ptr, SECTION_BLOCKS - 2);
          this.tia.pf2 = this.readRomIndirectY(ZP.PF2Ptr, SECTION_BLOCKS - 2);
          regY = (this.ram[ZP.lineNum] - 1) & 0xFF;
          if (regY === 0) {
            flushScanline();
            state = 'EXIT';
            break;
          }
          regX = this.ram[ZP.blockNum];
          // Apply fine position if not already applied
          this.tia.posP1 = decodePosX(this.ram[ZP.XPos1Lst + regX], this.ram[ZP.State1Lst + regX]);
          state = 'JMP_6';
          break;
        }

        case 'JMP_6': {
          // JmpPoint6 ($F2B7): second half of new block, line 6
          this.ram[ZP.blockLine] = (BLOCK_SIZE - 8) >>> 1; // 12
          regA = calcMissileEnable(regY);
          carry = regY >= JET_Y;
          // STA WSYNC ($F2C7)
          flushScanline();

          // new block, line 7 ($F2C9)
          this.tia.enam0 = regA;
          if (!carry) {
            this.writeGRP0(this.readRomIndirectY(ZP.shapePtr0, regY));
          }
          const st = this.ram[ZP.State1Lst + regX];
          this.tia.nusiz1 = st & NUSIZ_MASK;
          this.tia.refp1 = st & DIRECTION_FLAG;
          regY = (regY - 1) & 0xFF;
          this.ram[ZP.lineNum] = regY;
          if (regY === 0) {
            flushScanline();
            state = 'EXIT';
            break;
          }
          this.hmClear();
          regX = (regX + 1) & 0xFF;
          this.checkBlockCollisionsLine7(regX);
          state = 'ENTER_KERNEL_5';
          break;
        }

        case 'JMP_5': {
          // JmpPoint5 ($F340): LDA #12; STA blockLine; BNE .enterKernel5
          this.ram[ZP.blockLine] = (BLOCK_SIZE - 8) >>> 1; // 12
          state = 'ENTER_KERNEL_5';
          break;
        }

        case 'ENTER_KERNEL_5': {
          // .enterKernel5 ($F2F9): STA WSYNC ends line 7 (or Scanline 0 for JmpPoint5)
          flushScanline();

          // new block, line 8 ($F2FB)
          if (regY < JET_Y) {
            this.writeGRP0(this.readRomIndirectY(ZP.shapePtr0, regY));
          }
          this.tia.pf1 = this.readRomIndirectY(ZP.PF1Ptr, SECTION_BLOCKS - 3);
          this.tia.pf2 = this.readRomIndirectY(ZP.PF2Ptr, SECTION_BLOCKS - 3);
          regY = (this.ram[ZP.lineNum] - 1) & 0xFF;
          if (regY === 0) {
            flushScanline();
            state = 'EXIT';
            break;
          }
          this.checkBlockCollisionsLine8(regX);
          state = 'ENTER_KERNEL_4';
          break;
        }

        case 'JMP_4': {
          // JmpPoint4 ($F346): LDA #12; STA blockLine; BNE .enterKernel4
          this.ram[ZP.blockLine] = (BLOCK_SIZE - 8) >>> 1; // 12
          state = 'ENTER_KERNEL_4';
          break;
        }

        case 'ENTER_KERNEL_4': {
          // .enterKernel4 ($F320)
          regA = calcMissileEnable(regY);
          carry = regY >= JET_Y;
          // STA WSYNC ($F32C)
          flushScanline();

          // new block, line 9 (= begin of even line, $F32E)
          this.tia.enam0 = regA;
          if (!carry) {
            this.writeGRP0(this.readRomIndirectY(ZP.shapePtr0, regY));
          }
          regY = (regY - 1) & 0xFF;
          this.ram[ZP.lineNum] = regY;
          if (regY === 0) {
            flushScanline();
            state = 'EXIT';
            break;
          }
          state = 'LOOP_KERNEL';
          break;
        }

        default:
          state = 'EXIT';
          break;
      }
    }
  }

  /**
   * Helper to render a 6-column (48px centered at X=56..103) status row into frameBuffer
   */
  renderStatusScanline(scanlineIdx, bgColor, fgColor, cols, ballEnabled = false, ballColor = 0) {
    if (scanlineIdx >= SCREEN_HEIGHT) return;
    const rowOffset = scanlineIdx * SCREEN_WIDTH;
    const ballX = this.tia.posBL;

    for (let x = 0; x < SCREEN_WIDTH; x++) {
      if (x < 8) {
        this.frameBuffer[rowOffset + x] = BLACK;
        continue;
      }
      let pixelColor = bgColor;
      if (ballEnabled && (x === ballX || x === ballX + 1)) {
        pixelColor = ballColor;
      }
      if (x >= 56 && x < 104) {
        const rel = x - 56;
        const colIdx = rel >>> 3; // 0..5
        const bitIdx = 7 - (rel & 7);
        if (((cols[colIdx] >>> bitIdx) & 1) !== 0) {
          pixelColor = fgColor;
        }
      }
      this.frameBuffer[rowOffset + x] = pixelColor;
    }
  }

  /**
   * Execute DisplayState ($F350..$F489): renders status panel (score, fuel, lives/copyright)
   * and performs final block collision check.
   */
  runDisplayState() {
    let scanline = NUM_LINES; // starts at scanline 160
    const zero1Col = this.ram[ZP.zero1];
    const stateBK = this.ram[ZP.stateBKColor];
    const statePF = this.ram[ZP.statePFColor];
    const playerCol = this.ram[ZP.playerColor];
    const emptyCols = [0, 0, 0, 0, 0, 0];

    // Finish display kernel ($F350..$F388): 1 black border line + 1 grey setup line
    this.writeGRP1(0);
    this.writeGRP0(0);
    this.tia.pf0 = 0;
    this.tia.pf1 = 0;
    this.tia.pf2 = 0;
    this.tia.refp0 = 0;
    this.tia.refp1 = 0;
    this.ram[ZP.reflect0] = 0;
    this.tia.vdelp0 = 7;
    this.ram[ZP.lineNum] = 7;
    this.hmClear();

    this.renderStatusScanline(scanline++, zero1Col, playerCol, emptyCols);
    this.renderStatusScanline(scanline++, stateBK, playerCol, emptyCols);

    // Display score ($F393..$F3BA): 8 scanlines (Y = 7 down to 0)
    for (let y = 7; y >= 0; y--) {
      this.ram[ZP.temp2] = y;
      const d5 = this.readRomIndirectY(ZP.scorePtr1 + 10, y);
      this.ram[ZP.temp] = d5;
      const cols = [
        this.readRomIndirectY(ZP.scorePtr1 + 0, y),
        this.readRomIndirectY(ZP.scorePtr1 + 2, y),
        this.readRomIndirectY(ZP.scorePtr1 + 4, y),
        this.readRomIndirectY(ZP.scorePtr1 + 6, y),
        this.readRomIndirectY(ZP.scorePtr1 + 8, y),
        d5
      ];
      this.renderStatusScanline(scanline++, stateBK, playerCol, cols);
    }

    // FinishDigits ($FF9D): 2 gap scanlines
    this.renderStatusScanline(scanline++, stateBK, zero1Col, emptyCols);
    this.renderStatusScanline(scanline++, stateBK, zero1Col, emptyCols);

    // Display fuel ($F3C2..$F3F1): 15 scanlines (Y = 14 down to 0)
    for (let y = 14; y >= 0; y--) {
      this.ram[ZP.temp2] = y;
      const f4 = FUEL_TAB_4[y];
      this.ram[ZP.temp] = f4;
      const ballOn = (ENABL_TAB[y] & ENABLE) !== 0;
      const cols = [
        0x00,
        FUEL_TAB_0[y],
        FUEL_TAB_1[y],
        FUEL_TAB_2[y],
        FUEL_TAB_3[y],
        f4
      ];
      this.renderStatusScanline(scanline++, stateBK, zero1Col, cols, ballOn, statePF);
    }

    // FinishDigits ($FF9D): 2 gap scanlines
    this.renderStatusScanline(scanline++, stateBK, playerCol, emptyCols);
    this.renderStatusScanline(scanline++, stateBK, playerCol, emptyCols);

    // Animate copyright message ($F3F9..$F419)
    let yScroll = 15;
    const gmInc = (this.ram[ZP.gameMode] + 1) & 0xFF;
    if (gmInc === 0) {
      // gameMode == $FF (game over)
      this.ram[ZP.livesPtr] = PTR_SPACE;
      const a = this.ram[ZP.frameCnt] >>> 3;
      if (a < 20) {
        if (a < 12) {
          yScroll = 7;
        } else {
          yScroll = (a - 4) & 0xFF; // carry is 1 from CMP #12
        }
      }
    } else {
      yScroll = 7;
    }
    this.ram[ZP.temp3] = yScroll;

    // Display lives and copyright ($F41A..$F448): 8 scanlines (lineNum = 7 down to 0)
    for (let ln = 7; ln >= 0; ln--) {
      const y = this.ram[ZP.temp3];
      const c5 = ROM_PAGE_FB[(0xA8 + y) & 0xFF]; // Copyright5,Y ($FBA8)
      this.ram[ZP.temp] = c5;
      const c4 = ROM_PAGE_FB[(0x98 + y) & 0xFF]; // Copyright4,Y ($FB98)
      const lives = this.readRomIndirectY(ZP.livesPtr, y);
      this.ram[ZP.temp3] = (y - 1) & 0xFF;
      const c1 = ROM_PAGE_FB[(0x68 + y) & 0xFF]; // Copyright1,Y ($FB68)
      const c2 = ROM_PAGE_FB[(0x78 + y) & 0xFF]; // Copyright2,Y ($FB78)
      const c3 = ROM_PAGE_FB[(0x88 + y) & 0xFF]; // Copyright3,Y ($FB88)
      this.ram[ZP.lineNum] = (this.ram[ZP.lineNum] - 1) & 0xFF;

      const cols = [lives, c1, c2, c3, c4, c5];
      this.renderStatusScanline(scanline++, stateBK, playerCol, cols);
    }

    // Finalize status bar & check collisions for the last displayed block ($F44A..$F489)
    this.tia.vdelp0 = 0;
    this.writeGRP1(0);
    this.writeGRP0(0);

    const lastBlockIdx = this.ram[ZP.blockOffset] >= (BLOCK_SIZE - 6) ? 1 : 0;
    if (this.tia.cxm0p & 0x80) {
      this.ram[ZP.hitEnemyIdx] = lastBlockIdx;
    }
    if (this.tia.cxp0fb & 0x80) {
      this.ram[ZP.PFCrashFlag] = lastBlockIdx;
    }
    if (this.tia.cxm0fb & 0x80) {
      this.ram[ZP.missileFlag] = lastBlockIdx;
    }
    if (this.tia.cxp1fb & 0x80) {
      this.ram[ZP.blockLst + lastBlockIdx] |= PF_COLLIDE_FLAG;
    }
    if (this.tia.cxppmm & 0x80) {
      this.ram[ZP.collidedEnemy] = lastBlockIdx;
    }
  }

  /**
   * Execute VBLANK game state update ($F48A..$FA8E)
   */
  runVBlankLogic() {
    const swchb = this.readSWCHB();
    const swcha = this.readSWCHA();

    // *** Update frameCnt, check for screensaver ($F48A..$F4B9) ***
    this.ram[ZP.frameCnt] = (this.ram[ZP.frameCnt] - 1) & 0xFF;
    if (this.ram[ZP.frameCnt] === 0) {
      if (((this.ram[ZP.gameMode] + 1) & 0xFF) === 0) {
        this.swapPlayers();
      }
      this.ram[ZP.SS_Delay] = (this.ram[ZP.SS_Delay] + 1) & 0xFF;
      if (this.ram[ZP.SS_Delay] === 0) {
        // SEC; ROR SS_Delay -> 0x80
        this.ram[ZP.SS_Delay] = 0x80;
      }
    }

    let maskA = (swchb & BW_MASK) !== 0 ? 0xFF : 0x0F;
    let xorY = 0x00;
    if ((this.ram[ZP.SS_Delay] & 0x80) !== 0) {
      maskA &= 0xF7;
      xorY = this.ram[ZP.SS_Delay];
    }
    this.ram[ZP.SS_XOR] = (xorY << 1) & 0xFF;
    this.ram[ZP.SS_Mask] = maskA;

    // *** Randomly start movement of enemies ($F4BA..$F4D9) ***
    const rnd = this.ram[ZP.random];
    const rndCarry = (((rnd << 3) ^ rnd) & 0x80) !== 0 ? 1 : 0;
    this.ram[ZP.random] = ((rnd << 1) | rndCarry) & 0xFF;

    if ((this.ram[ZP.frameCnt] & 0x0F) === 0) {
      let idx = this.ram[ZP.random] & 0x07;
      if (idx >= 5) {
        idx -= 5;
      }
      this.ram[ZP.blockLst + idx] |= ENEMY_MOVE_FLAG;
    }

    // *** Animate and move enemy objects ($F4DA..$F572) ***
    for (let x = NUM_BLOCKS - 1; x >= 0; x--) {
      let y = this.ram[ZP.Shape1IdLst + x];
      if (y < ID_SHIP) {
        const animMask = y >= ID_PLANE ? 0x01 : 0x0F;
        if ((this.ram[ZP.frameCnt] & animMask) === 0) {
          y = ANIMATE_ID_TAB[y];
          this.ram[ZP.Shape1IdLst + x] = y;
        }
      }

      // Check for move and direction change
      let doMove = false;
      if (this.ram[ZP.gameMode] === 0 && (this.ram[ZP.level] >>> 1) !== 0) {
        if (y === ID_PLANE) {
          doMove = true;
        } else if (y > ID_PLANE && y < ID_BRIDGE) {
          if ((this.ram[ZP.frameCnt] & 0x01) === 0) {
            const bFlags = this.ram[ZP.blockLst + x];
            if ((bFlags & ENEMY_MOVE_FLAG) !== 0) {
              doMove = true;
              if ((bFlags & PF_COLLIDE_FLAG) !== 0) {
                if ((bFlags & PATROL_FLAG) === 0) {
                  this.ram[ZP.State1Lst + x] ^= DIRECTION_FLAG;
                  this.ram[ZP.blockLst + x] = bFlags | PATROL_FLAG;
                }
              } else {
                this.ram[ZP.blockLst + x] = bFlags & (~PATROL_FLAG & 0xFF);
              }
            }
          }
        }
      }

      if (doMove) {
        // .xMoveEnemy ($F528..$F565)
        let coarseY = this.ram[ZP.XPos1Lst + x];
        const st = this.ram[ZP.State1Lst + x];
        const moveLeft = (st & DIRECTION_FLAG) !== 0;
        let remA = ((st >>> 4) ^ 0x07) & 0x0F;

        if (!moveLeft) {
          // Moving right (Carry = 0)
          remA = (remA + 1) & 0xFF;
          if (remA >= 15) {
            remA = (remA - 15) & 0xFF;
            coarseY = (coarseY + 1) & 0xFF;
          }
          if (coarseY >= 10 && remA >= 10) {
            coarseY = 0;
            remA = 0;
          }
          this.ram[ZP.XPos1Lst + x] = coarseY;
        } else {
          // Moving left (Carry = 1)
          if (remA >= 1) {
            remA = (remA - 1) & 0xFF;
            // BCS .contMoveX2 (skips STY XPos1Lst,X, though coarseY is unchanged)
          } else {
            remA = (remA - 1 + 15) & 0xFF; // 14
            coarseY = (coarseY - 1) & 0xFF;
            if ((coarseY & 0x80) !== 0) {
              coarseY = 10;
              remA = 9;
            }
            this.ram[ZP.XPos1Lst + x] = coarseY;
          }
        }

        const fineNibble = ((remA ^ 0x07) << 4) & 0xF0;
        this.ram[ZP.State1Lst + x] = (this.ram[ZP.State1Lst + x] & 0x0F) | fineNibble;
      }

      // Clear PF_COLLIDE_FLAG ($F566)
      this.ram[ZP.blockLst + x] &= (~PF_COLLIDE_FLAG & 0xFF);
    }

    // *** Read joystick ($F573..$F59E) ***
    let joyA = swcha;
    if (this.ram[ZP.player] !== 0) {
      joyA = (joyA << 4) & 0xFF;
    }
    joyA &= 0xF0;
    const rawJoyX = joyA;
    // Roll 4 bits from joyA into joystick
    this.ram[ZP.joystick] = ((this.ram[ZP.joystick] << 4) | (joyA >>> 4)) & 0xFF;

    const fireInpt = this.readINPT4(this.ram[ZP.player]);
    if (rawJoyX !== 0xF0 || (fireInpt & 0x80) === 0) {
      // .joystickMoved ($F591)
      if (this.ram[ZP.gameMode] === INTRO_SCROLL) {
        this.ram[ZP.speedY] = 64;
        this.ram[ZP.gameMode] = 0;
      }
      this.ram[ZP.SS_Delay] = 0;
    }

    // *** Check gameMode ($F59F..$F5F2) ***
    const gm = this.ram[ZP.gameMode];
    if (gm !== 0) {
      if ((gm & 0x80) !== 0) {
        // .gameOver ($F5C1)
        if (((gm + 1) & 0xFF) !== 0) {
          this.ram[ZP.gameMode] = (gm - 1) & 0xFF;
          if ((this.ram[ZP.gameMode] & 0x80) === 0) {
            // Transitioned from $80 to $7F: initialize next life / player
            this.ram[ZP.shapePtr0] = 0;
            if (this.ram[ZP.livesPtr2] !== PTR_COPYRIGHT0) {
              this.swapPlayers();
            }
            if (this.ram[ZP.livesPtr] === PTR_COPYRIGHT0) {
              this.finishGame();
            } else {
              // .initPlayer ($F5DE)
              this.gameInit(22);
              this.ram[ZP.blockLst + 5] |= PF_ROAD_FLAG;
              this.ram[ZP.randomLo] = this.ram[ZP.randomLoSave];
              this.ram[ZP.randomHi] = this.ram[ZP.randomHiSave];
            }
          }
        }
      } else if (gm >= INTRO_SCROLL + 1) {
        if (gm === INTRO_SCROLL + 1) {
          // Decrease lives ($F5AC)
          let lp = this.ram[ZP.livesPtr];
          if (lp === 0) {
            this.finishGame();
            this.doSoundAndSwitches();
            return;
          }
          const pIdx = this.ram[ZP.player] & 1;
          lp = (lp - DIGIT_H) & 0xFF;
          if (lp === 0) {
            lp = PTR_COPYRIGHT0; // <Space + 1
          }
          if (lp === PTR_MAXOUT) {
            // Initial life grant at start of game ($58 - 8 = $50 -> reset lives to 3 or 30)
            if (this.startingLives === 30) {
              lp = PTR_NINE; // Show '9' in 1-digit HUD while pool holds remaining 21 lives
              this.extraLivesPool[pIdx] = 21;
            } else {
              lp = PTR_THREE;
              this.extraLivesPool[pIdx] = 0;
            }
          } else if (this.extraLivesPool[pIdx] > 0) {
            // Consume from 30-lives pool first while keeping on-screen digit at '9'
            this.extraLivesPool[pIdx]--;
            lp = PTR_NINE;
          }
          this.ram[ZP.livesPtr] = lp;
        }
        // .startGame ($F5BD)
        this.ram[ZP.gameMode] = (this.ram[ZP.gameMode] - 1) & 0xFF;
      }
      this.doSoundAndSwitches();
      return;
    }

    // *** Game is running (gameMode == 0): Check collisions ($F5F3..$F639) ***
    let skipToSound = false;
    let triggerEnemyExplosion = false;
    let explosionIdx = 0;
    let explosionStartId = ID_EXPLOSION1;

    const colEnemy = this.ram[ZP.collidedEnemy];
    if ((colEnemy & 0x80) === 0) {
      const shapeId = this.ram[ZP.Shape1IdLst + colEnemy];
      if (shapeId >= ID_PLANE) {
        if (shapeId < ID_BRIDGE) {
          // Collided with plane, heli, or ship
          this.looseJet(1, 0x1F);
          explosionIdx = colEnemy;
          explosionStartId = ID_EXPLOSION2;
          triggerEnemyExplosion = true;
        } else if (shapeId === ID_BRIDGE) {
          // Collided with bridge
          this.ram[ZP.sectionEnd] = (this.ram[ZP.sectionEnd] + 1) & 0xFF;
          this.looseJet(1, 0x1F);
          explosionIdx = colEnemy;
          explosionStartId = ID_EXPLOSION2;
          triggerEnemyExplosion = true;
        } else {
          // .refuel ($F613): shapeId > ID_BRIDGE (ID_FUEL, Carry = 1 from CMP #ID_BRIDGE!)
          const sumFuel = this.ram[ZP.fuelHi] + 1 + 1; // ADC #$01 with Carry = 1 -> +2!
          let sndX = 4;
          if (sumFuel > 0xFF) {
            this.ram[ZP.fuelHi] = 0xFF;
            this.ram[ZP.fuelLo] = 0xFF;
            sndX = 3;
          } else {
            this.ram[ZP.fuelHi] = sumFuel & 0xFF;
          }
          if (sndX !== this.ram[ZP.sound0Id]) {
            this.ram[ZP.sound0Id] = sndX;
            this.ram[ZP.sound0Cnt] = 0x08;
          }
        }
      }
    }

    if (!triggerEnemyExplosion) {
      // .endCollisions ($F62D): Check playfield crash
      if ((this.ram[ZP.PFCrashFlag] & 0x80) === 0) {
        this.looseJet(1, 0x1F);
        this.doSoundAndSwitches();
        return;
      }

      // Decrease fuel ($F63A..$F64F)
      const fLo = this.ram[ZP.fuelLo];
      if (fLo >= 0x20) {
        this.ram[ZP.fuelLo] = (fLo - 0x20) & 0xFF;
      } else {
        if (this.ram[ZP.fuelHi] === 0) {
          // Out of fuel!
          this.looseJet(2, 0x23);
          this.doSoundAndSwitches();
          return;
        }
        this.ram[ZP.fuelHi] = (this.ram[ZP.fuelHi] - 1) & 0xFF;
        this.ram[ZP.fuelLo] = (fLo - 0x20) & 0xFF;
      }

      // *** Move jet left or right ($F650..$F694) ***
      const joyY = this.ram[ZP.joystick];
      const lr = (joyY & (MOVE_LEFT | MOVE_RIGHT)) ^ (MOVE_LEFT | MOVE_RIGHT);
      if (lr === 0) {
        this.ram[ZP.dXSpeed] = 0;
        this.ram[ZP.speedX] = 0;
        this.ram[ZP.shapePtr0] = PTR_JET_STRAIGHT_M1;
      } else {
        const dxSum = this.ram[ZP.dXSpeed] + 8;
        const dxCarry = dxSum > 0xFF;
        if (!dxCarry) {
          this.ram[ZP.dXSpeed] = dxSum & 0xFF;
        }
        const refA = joyY & MOVE_RIGHT;
        this.ram[ZP.reflect0] = refA;
        if (refA !== 0) {
          // Moving LEFT
          if (dxCarry) {
            this.ram[ZP.playerX] = (this.ram[ZP.playerX] - 1) & 0xFF;
            this.ram[ZP.speedX] = refA;
          } else {
            const sub = this.ram[ZP.speedX] - this.ram[ZP.dXSpeed];
            if (sub < 0) {
              this.ram[ZP.playerX] = (this.ram[ZP.playerX] - 1) & 0xFF;
            }
            this.ram[ZP.speedX] = sub & 0xFF;
          }
        } else {
          // Moving RIGHT
          if (dxCarry) {
            this.ram[ZP.playerX] = (this.ram[ZP.playerX] + 1) & 0xFF;
            this.ram[ZP.speedX] = 0;
          } else {
            let spdA = this.ram[ZP.speedX];
            if ((joyY & 0x80) !== 0) {
              spdA = 0xFF; // First frame moving right
            }
            const add = spdA + this.ram[ZP.dXSpeed];
            if (add > 0xFF) {
              this.ram[ZP.playerX] = (this.ram[ZP.playerX] + 1) & 0xFF;
            }
            this.ram[ZP.speedX] = add & 0xFF;
          }
        }
        this.ram[ZP.shapePtr0] = PTR_JET_MOVE_M1;
      }

      // *** Change jet vertical speed ($F695..$F6B3) ***
      const spdX = this.ram[ZP.speedY];
      if ((joyY & MOVE_UP) === 0) {
        // UP pressed
        const nextSpd = spdX + 2;
        if (nextSpd <= 0xFF) {
          this.ram[ZP.speedY] = nextSpd;
        }
      } else if ((joyY & MOVE_DOWN) === 0) {
        // DOWN pressed
        if (spdX >= 0x41) {
          this.ram[ZP.speedY] = (spdX - 2) & 0xFF;
        }
      } else {
        // Vertically neutral: return toward 0x80
        if (spdX < 0x80) {
          this.ram[ZP.speedY] = (spdX + 2) & 0xFF;
        } else if (spdX > 0x80) {
          this.ram[ZP.speedY] = (spdX - 2) & 0xFF;
        }
      }

      // *** Check missile hit enemy ($F6B4..$F6BE) ***
      const hitIdx = this.ram[ZP.hitEnemyIdx];
      if ((hitIdx & 0x80) === 0 && this.ram[ZP.Shape1IdLst + hitIdx] >= ID_PLANE) {
        explosionIdx = hitIdx;
        explosionStartId = ID_EXPLOSION1;
        triggerEnemyExplosion = true;
      }
    }

    if (triggerEnemyExplosion) {
      // .contJetExplosion ($F6BF..$F72D)
      const hitY = this.ram[ZP.Shape1IdLst + explosionIdx];
      this.ram[ZP.Shape1IdLst + explosionIdx] = explosionStartId;
      this.ram[ZP.bridgeSound] = 23;
      if (hitY === ID_BRIDGE) {
        this.ram[ZP.bridgeExplode] = 23;
        this.ram[ZP.State1Lst + explosionIdx] = 0xE0 | TWO_COPIES;
        this.ram[ZP.XPos1Lst + explosionIdx] = 4;
        this.ram[ZP.sectionEnd] = (this.ram[ZP.sectionEnd] + 1) & 0xFF;
      }

      // Increase score ($F6D7..$F729)
      let xScore = 8;
      let aScore = SCORE_TAB[hitY];
      if ((aScore & 0x80) !== 0) {
        aScore &= 0x7F;
        if (this.ram[ZP.scorePtr1 + 8] === PTR_SPACE) {
          this.ram[ZP.scorePtr1 + 8] = PTR_ZERO;
        }
        xScore = 6;
      }

      let maxOutTriggered = false;
      while (xScore >= 0) {
        const savedA = aScore;
        if (xScore === 2) {
          // Check for bonus life at every 10,000 points
          let lp = this.ram[ZP.livesPtr];
          if (lp !== PTR_NINE) {
            let carry = 1;
            if (lp > PTR_NINE) {
              lp = 0xFF;
              carry = 1;
            } else {
              carry = 0;
            }
            this.ram[ZP.livesPtr] = (lp + DIGIT_H + carry) & 0xFF;
          }
        }

        if (this.ram[ZP.scorePtr1 + xScore] === PTR_SPACE) {
          this.ram[ZP.scorePtr1 + xScore] = PTR_ZERO;
        }
        const sumScore = savedA + this.ram[ZP.scorePtr1 + xScore];
        if (sumScore < PTR_MAXOUT) {
          this.ram[ZP.scorePtr1 + xScore] = sumScore & 0xFF;
          break;
        }
        this.ram[ZP.scorePtr1 + xScore] = (sumScore - PTR_MAXOUT) & 0xFF;
        aScore = DIGIT_H;
        xScore -= 2;
        if (xScore < 0) {
          maxOutTriggered = true;
        }
      }

      if (maxOutTriggered) {
        // Score > 999,990: set score to !!!!!!, game over ($F71B..$F727)
        this.setScorePtr1(PTR_MAXOUT, 10);
        this.ram[ZP.livesPtr] = PTR_COPYRIGHT0;
        this.looseJet(1, 0x1F);
        this.doSoundAndSwitches();
        return;
      }

      // .noMissile ($F72A): disable missile after hit
      this.ram[ZP.missileY] = 0xB4;
    } else {
      // *** Move or fire missiles ($F72E..$F75C) ***
      if ((this.ram[ZP.missileFlag] & 0x80) === 0) {
        // Missile hit playfield: disable missile
        this.ram[ZP.missileY] = 0xB4;
      } else {
        const mY = this.ram[ZP.missileY];
        if (mY < MAX_MISSILE + 1) {
          // Move active missile upwards
          const nextMY = (mY + MISSILE_SPEED) & 0xFF;
          let diffBit = swchb;
          if (this.ram[ZP.player] === 0) {
            diffBit = (diffBit << 1) & 0xFF;
          }
          if ((diffBit & 0x80) === 0) {
            // Guided missile (amateur / B difficulty)
            this.ram[ZP.missileX] = (this.ram[ZP.playerX] + 5) & 0xFF;
          }
          this.ram[ZP.missileY] = nextMY;
        } else {
          // .checkFire ($F748)
          if ((this.readINPT4(this.ram[ZP.player]) & 0x80) === 0) {
            this.ram[ZP.missileSound] = 0x0F;
            this.ram[ZP.missileX] = (this.ram[ZP.playerX] + 5) & 0xFF;
            this.ram[ZP.missileY] = MIN_MISSILE;
          } else {
            this.ram[ZP.missileY] = 0xB4;
          }
        }
      }
    }

    this.doSoundAndSwitches();
  }

  /**
   * Execute DoSound ($F75D..$F806), Console Switch Check ($F823..$F84E),
   * and Section/Block Generation ($F84E..$FA8E).
   */
  doSoundAndSwitches() {
    // *** Channel 0 Sound ($F75D..$F7D9) ***
    let yFreq0 = 0x1C;
    let aCnt0 = this.ram[ZP.sound0Cnt];
    let xId0 = this.ram[ZP.sound0Id];
    let audc0 = this.tia.audc0;
    let audf0 = this.tia.audf0;
    let audv0 = 0;

    if (xId0 !== 0) {
      xId0 = (xId0 - 1) & 0xFF;
      let isNoise = false;
      if (xId0 === 0) {
        // sound0Id == 1 (jet crash explosion)
        isNoise = true;
      } else {
        yFreq0 = 0x0F;
        if (xId0 < 2) {
          // sound0Id == 2 (out of fuel explosion)
          yFreq0 = 0x08;
          isNoise = true;
        }
      }

      let xVol0 = 0;
      let aTone0 = 0;
      if (isNoise) {
        // LF770
        xVol0 = aCnt0 >>> 1;
        aTone0 = 0x08; // white noise
      } else {
        // LF776: sound0Id == 3 (tank full) or 4 (refueling)
        if (xId0 !== 2) {
          yFreq0 = 0x1F;
        }
        xVol0 = aCnt0;
        aTone0 = 0x04; // high pure tone
      }

      this.ram[ZP.sound0Cnt] = (this.ram[ZP.sound0Cnt] - 1) & 0xFF;
      if (this.ram[ZP.sound0Cnt] === 0) {
        this.ram[ZP.sound0Id] = 0;
      }
      audc0 = aTone0;
      audf0 = yFreq0;
      audv0 = xVol0;
    } else {
      // LF789: Low fuel warning or jet engine sound
      if (this.ram[ZP.gameMode] !== 0) {
        // .mute0: gameMode != 0 leaves xId0 = 0 in AUDV0
        audv0 = 0;
      } else {
        let doJetEngine = true;
        const fHi = this.ram[ZP.fuelHi];
        if (fHi < 0x40) {
          let ySnd = this.ram[ZP.sound0Cnt];
          if (ySnd === 0) {
            ySnd = 0x3F;
          }
          ySnd = (ySnd - 1) & 0xFF;
          this.ram[ZP.sound0Cnt] = ySnd;
          const fLo = this.ram[ZP.fuelLo];
          this.ram[ZP.temp] = fLo;

          if (fHi < 0x04) {
            // Very low fuel siren pitch calculation ($F7A3..$F7AE)
            let a = fHi;
            let t = fLo;
            let c = 0; // Carry = 0 from CMP #$04
            for (let i = 0; i < 2; i++) {
              const nextC = (t & 0x80) ? 1 : 0;
              t = ((t << 1) | c) & 0xFF;
              const nextC2 = (a & 0x80) ? 1 : 0;
              a = ((a << 1) | nextC) & 0xFF;
              c = nextC2;
            }
            this.ram[ZP.temp] = t;
            a = ((a ^ 0xFF) + 0x20 + c) & 0xFF;
            audf0 = a;
            audc0 = 0x0C;
            audv0 = 0x0F;
            doJetEngine = false;
          } else if (ySnd >= 0x1C) {
            audf0 = ySnd >>> 1;
            audc0 = 0x0C;
            audv0 = 0x0F;
            doJetEngine = false;
          }
        }

        if (doJetEngine) {
          // .jetSound ($F7BD..$F7D9)
          audf0 = (((this.ram[ZP.speedY] >>> 4) ^ 0xFF) + 0x1F + 1) & 0xFF;
          const vIdx = this.ram[ZP.joystick] & (MOVE_UP | MOVE_DOWN);
          audv0 = VOLUME_TAB[vIdx];
          audc0 = 0x08;
        }
      }
    }

    this.tia.audc0 = audc0 & 0x0F;
    this.tia.audf0 = audf0 & 0x1F;
    this.tia.audv0 = audv0 & 0x0F;

    // *** Channel 1 Sound: Missile fire or bridge/enemy explosion ($F7DB..$F806) ***
    const mSnd = this.ram[ZP.missileSound];
    if (mSnd !== 0) {
      this.ram[ZP.missileSound] = (mSnd - 1) & 0xFF;
      const bSnd = this.ram[ZP.bridgeSound];
      if (bSnd !== 0) {
        // .doBridge ($F7F3)
        this.ram[ZP.bridgeSound] = (bSnd - 1) & 0xFF;
        this.tia.audv1 = ((bSnd >>> 1) + 4) & 0x0F;
        this.tia.audf1 = (this.ram[ZP.random] | 0x18) & 0x1F;
        this.tia.audc1 = 0x08;
      } else {
        this.tia.audf1 = ((mSnd ^ 0xFF) + 0x1C + 1) & 0x1F;
        this.tia.audc1 = 0x0C;
        this.tia.audv1 = 0x08;
      }
    } else {
      const bSnd = this.ram[ZP.bridgeSound];
      if (bSnd === 0) {
        this.tia.audv1 = 0;
      } else {
        this.ram[ZP.bridgeSound] = (bSnd - 1) & 0xFF;
        this.tia.audv1 = ((bSnd >>> 1) + 4) & 0x0F;
        this.tia.audf1 = (this.ram[ZP.random] | 0x18) & 0x1F;
        this.tia.audc1 = 0x08;
      }
    }

    // *** Check Console Switches ($F823..$F84E) ***
    const swchb = this.readSWCHB();
    if ((swchb & 0x01) === 0) {
      // RESET pressed
      this.ram[ZP.player] = this.ram[ZP.gameVariation];
      this.executeReset(0xF7);
      return;
    }

    if ((swchb & 0x02) === 0) {
      // SELECT pressed
      this.ram[ZP.gameDelay] = (this.ram[ZP.gameDelay] - 1) & 0xFF;
      if ((this.ram[ZP.gameDelay] & 0x80) !== 0) {
        const gv = (this.ram[ZP.gameVariation] ^ 0x01) & 0xFF;
        this.ram[ZP.gameVariation] = gv;
        this.ram[ZP.SS_Delay] = gv;
        this.ram[ZP.player] = gv;
        const digitPtr = ((gv << 3) + DIGIT_H) & 0xFF; // PTR_ONE (0x08) or PTR_TWO (0x10)
        this.setScorePtrs(digitPtr);
        this.finishGame();
        this.ram[ZP.gameDelay] = 0x1E;
      }
    } else {
      this.ram[ZP.gameDelay] = 0x82; // Y was $82 from VSYNC setup ($F80B)
    }

    // *** Check if new block generation is needed ($F84E..$FA8E) ***
    const gm = this.ram[ZP.gameMode];
    if ((gm & 0x80) !== 0) {
      return;
    }
    if (gm === INTRO_SCROLL) {
      this.ram[ZP.shapePtr0] = PTR_JET_STRAIGHT_M1;
      return;
    }

    this.advanceScrollAndGenerateBlocks();
  }

  /**
   * .setBlockVars ($F85D..$FA8E): scrolls the river up to 3 scanlines per frame
   * and procedurally generates new blocks/sections when blockOffset reaches 32.
   */
  advanceScrollAndGenerateBlocks() {
    this.ram[ZP.blockNum] = 2;
    while (true) {
      this.ram[ZP.blockNum] = (this.ram[ZP.blockNum] - 1) & 0xFF;
      if ((this.ram[ZP.blockNum] & 0x80) !== 0) {
        break;
      }

      const spdY = this.ram[ZP.speedY];
      let incOff = false;
      if (spdY >= 0xFE) {
        incOff = true;
      } else {
        const sumY = spdY + this.ram[ZP.posYLo];
        this.ram[ZP.posYLo] = sumY & 0xFF;
        if (sumY > 0xFF) {
          incOff = true;
        }
      }

      if (!incOff) continue;

      this.ram[ZP.blockOffset] = (this.ram[ZP.blockOffset] + 1) & 0xFF;
      if (this.ram[ZP.blockOffset] < BLOCK_SIZE) continue;

      // *** Create a new block ($F879..$FA8E) ***
      this.ram[ZP.blockOffset] = 0;
      this.ram[ZP.temp] = NUM_BLOCKS;
      this.ram[ZP.valleyWidth] = this.ram[ZP.level] < 5 ? NUM_BLOCKS : 0;

      // Shift all 6 block arrays down by 1 ($F88B..$F897)
      let xShift = 0;
      for (let t = NUM_BLOCKS; t > 0; t--) {
        for (let y = 5; y > 0; y--) {
          this.ram[ZP.blockLst + xShift] = this.ram[ZP.blockLst + xShift + 1];
          xShift++;
        }
        xShift++;
      }
      this.ram[ZP.temp] = 0;
      this.ram[ZP.State1Lst + 5] = 0;
      this.ram[ZP.blockLst + 5] &= PF_COLOR_FLAG;
      this.ram[ZP.prevPF1PatId] = this.ram[ZP.PF1PatId];

      this.ram[ZP.blockPart] = (this.ram[ZP.blockPart] - 1) & 0xFF;
      if (this.ram[ZP.blockPart] !== 0) {
        // First half of last block of section? ($F8A6..$F8C1)
        const xSec = (this.ram[ZP.sectionBlock] - 1) & 0xFF;
        if (xSec === 0) {
          this.ram[ZP.sectionEnd] = 0;
          const nextBlockFlag = (this.ram[ZP.level] & 1) !== 0
            ? PF_ROAD_FLAG
            : (PF_ROAD_FLAG | PF_COLOR_FLAG);
          this.ram[ZP.blockLst + 5] = nextBlockFlag;
        }
        this.nextRandom16();
      } else {
        // .nextBlock ($F8C2..$F934)
        this.ram[ZP.sectionBlock] = (this.ram[ZP.sectionBlock] - 1) & 0xFF;
        if (this.ram[ZP.sectionBlock] === 0) {
          this.saveSection();
          this.ram[ZP.sectionBlock] = SECTION_BLOCKS;
        }
        this.nextRandom16();

        let xSec = (this.ram[ZP.sectionBlock] - 1) & 0xFF;
        let newPatId = 0;
        if (xSec === 0) {
          this.ram[ZP.PF_State] = 0;
          newPatId = 12;
        } else if ((this.ram[ZP.level] & 1) !== 0) {
          newPatId = 7;
        } else {
          const pfSt = this.ram[ZP.PF_State];
          xSec = (xSec - 1) & 0xFF;
          let doRandomPatId = false;
          if (xSec === 0) {
            // Finish island before end of section ($F8E7)
            if (pfSt === (ISLAND_FLAG | CHANGE_FLAG)) {
              // .isSetBoth
              let nextSt = pfSt & ISLAND_FLAG;
              if (nextSt === 0) nextSt |= CHANGE_FLAG;
              this.ram[ZP.PF_State] = nextSt;
              newPatId = 0;
            } else {
              // .clearBoth
              this.ram[ZP.PF_State] = 0;
              doRandomPatId = true;
            }
          } else {
            // .notLastButOne ($F8ED)
            if ((((pfSt << 1) ^ pfSt) & 0x80) !== 0) {
              // .updateFlags ($F906)
              this.ram[ZP.PF_State] = (pfSt & CHANGE_FLAG) !== 0
                ? (ISLAND_FLAG | CHANGE_FLAG)
                : 0;
              doRandomPatId = true;
            } else if ((this.ram[ZP.randomLo] & 0x30) !== 0) {
              // .skipFlags (75% chance)
              doRandomPatId = true;
            } else {
              // .isSetBoth ($F8F8)
              let nextSt = pfSt & ISLAND_FLAG;
              if (nextSt === 0) nextSt |= CHANGE_FLAG;
              this.ram[ZP.PF_State] = nextSt;
              newPatId = 0;
            }
          }

          if (doRandomPatId) {
            // .skipFlags ($F910..$F92E)
            let maxAllowedY = 14;
            let aId = this.ram[ZP.randomLo] & 0x0F;
            if (aId < 2) {
              aId += 2;
            }
            if ((this.ram[ZP.PF_State] & ISLAND_FLAG) !== 0) {
              maxAllowedY = 13;
            }
            if (this.ram[ZP.valleyWidth] !== 0) {
              maxAllowedY = 8;
            }
            this.ram[ZP.temp] = maxAllowedY;
            if (aId >= maxAllowedY) {
              aId = maxAllowedY;
            }
            newPatId = aId;
          }
        }

        // .setPF1Id ($F92F)
        this.ram[ZP.PF1PatId] = newPatId;
        this.ram[ZP.blockPart] = BLOCK_PARTS;
      }

      // *** .nextBlockPart ($F935..$F98A): Compute PF1LstEnd, PF2LstEnd, and page flags ***
      const prevId = this.ram[ZP.prevPF1PatId];
      const currId = this.ram[ZP.PF1PatId];
      let xPat = prevId;
      const rawDiff = prevId - currId;
      this.ram[ZP.diffPF] = rawDiff & 0xFF;

      let doPage1Id = false;
      let aPrevId = 0;

      if (rawDiff < 0) {
        // New ID is bigger than prevId
        this.ram[ZP.diffPF] = (this.ram[ZP.diffPF] + 1) & 0xFF;
        const prevGe8 = xPat >= (SWITCH_PAGE_ID - 1);
        xPat = currId;
        if (prevGe8) {
          aPrevId = PF1_PAGE_FLAG | PF2_PAGE_FLAG | PF_COLOR_FLAG;
        } else if (xPat < SWITCH_PAGE_ID) {
          doPage1Id = true;
        } else {
          // LDA #-1; ADC prevPF1PatId (with Carry = 1) -> prevPF1PatId
          aPrevId = prevId;
        }
      } else {
        // .biggerPrev ($F951): Old ID is bigger or equal
        if (rawDiff !== 0) {
          this.ram[ZP.diffPF] = (this.ram[ZP.diffPF] - 1) & 0xFF;
        }
        if (xPat < SWITCH_PAGE_ID) {
          doPage1Id = true;
        } else {
          // .page0Id ($F967)
          if (currId >= SWITCH_PAGE_ID - 1) {
            aPrevId = PF1_PAGE_FLAG | PF2_PAGE_FLAG | PF_COLOR_FLAG;
          } else {
            // LDA #15; SBC PF1PatId (with Carry = 0) -> 14 - currId
            aPrevId = (14 - currId) & 0xFF;
          }
        }
      }

      if (doPage1Id) {
        // .page1Id ($F959)
        const pg = this.getPageFlag(xPat);
        const pat = this.loadPFPattern(pg, xPat);
        this.ram[ZP.PF1Lst + 5] = pat;
        this.ram[ZP.PF2Lst + 5] = 0;
      } else {
        // .prevId ($F975)
        this.ram[ZP.PF1Lst + 5] = aPrevId;
        const pg = ((this.getPageFlag(xPat) << 1) | 1) & 0xFF;
        this.loadPFPattern(pg, xPat);
      }

      // .contPage1 ($F97F): Swap PF1 and PF2 if island
      if ((this.ram[ZP.PF_State] & ISLAND_FLAG) !== 0) {
        const tmpPF = this.ram[ZP.PF1Lst + 5];
        this.ram[ZP.PF1Lst + 5] = this.ram[ZP.PF2Lst + 5];
        this.ram[ZP.PF2Lst + 5] = tmpPF;
      }

      // *** Create new object ($F98B..$FA8E) ***
      let objIdY = ID_BRIDGE;
      let objPosA = 63;

      if ((this.ram[ZP.blockLst + 5] & PF_ROAD_FLAG) !== 0) {
        this.ram[ZP.State1Lst + 5] = QUAD_SIZE;
        objIdY = ID_BRIDGE;
        objPosA = 63;
      } else {
        objIdY = ID_FUEL;
        const secSum = this.ram[ZP.sectionBlock] + this.ram[ZP.blockPart];
        let makeHouse = false;
        let makeEnemy = false;

        if (secSum >= SECTION_BLOCKS + BLOCK_PARTS) {
          makeHouse = true;
        } else {
          // Carry is 0 from CMP #18: LDA #64; SBC level -> 63 - level; ASL
          const thresh = ((63 - this.ram[ZP.level]) & 0xFF) << 1;
          if ((thresh & 0xFF) < this.ram[ZP.randomHi]) {
            makeEnemy = true;
          } else if ((this.ram[ZP.randomLo] & 0x40) !== 0) {
            makeHouse = true;
          }
        }

        if (makeHouse) {
          // .newHouse ($F9B2..$F9E0)
          objIdY = ID_HOUSE;
          const smallerId = Math.min(currId, prevId);
          this.ram[ZP.State1Lst + 5] = DOUBLE_SIZE;
          if ((this.ram[ZP.level] & 1) !== 0) {
            // Straight section (Carry = 1 from LSR level)
            objPosA = ((this.ram[ZP.randomLo] & 0x1F) + 8 + 1) & 0xFF;
            if (objPosA >= 25) {
              objPosA = (objPosA + 92 + 1) & 0xFF;
            }
          } else {
            objPosA = SHAPE_POS_TAB[smallerId];
            if ((this.ram[ZP.PF_State] & ISLAND_FLAG) !== 0 && smallerId !== 0) {
              objPosA = 71;
            }
          }
          // .setShapeDir ($FA20)
          if ((this.ram[ZP.randomLo] & 0x80) !== 0) {
            this.ram[ZP.State1Lst + 5] |= DIRECTION_FLAG;
          }
        } else {
          if (makeEnemy) {
            // .newEnemy ($F9E1..$F9F0)
            const mask = this.ram[ZP.level] >= 3 ? 0x07 : 0x01;
            objIdY = ENEMY_ID_TAB[mask & this.ram[ZP.randomHi]];
          }
          // .newFuel ($F9F1)
          if (objIdY === ID_SHIP) {
            this.ram[ZP.State1Lst + 5] = DOUBLE_SIZE;
          }

          let useStraightPos = false;
          if (currId === prevId) {
            this.ram[ZP.maxId] = currId;
            if ((this.ram[ZP.level] & 1) !== 0) {
              useStraightPos = true;
            }
          } else {
            this.ram[ZP.maxId] = Math.max(currId, prevId);
          }

          if (useStraightPos) {
            // Straight section object positioning ($FA04..$FA24, Carry = 1 from LSR level)
            let maxPos = this.ram[ZP.State1Lst + 5] === 0 ? 106 : 97;
            maxPos = (maxPos - this.ram[ZP.valleyWidth]) & 0xFF;
            this.ram[ZP.temp] = maxPos;
            objPosA = ((this.ram[ZP.randomLo] & 0x3F) + 45 + 1 + this.ram[ZP.valleyWidth]) & 0xFF;
            if (objPosA >= maxPos) {
              objPosA = maxPos;
            }
            if ((this.ram[ZP.randomLo] & 0x80) !== 0 && objIdY !== ID_FUEL) {
              this.ram[ZP.State1Lst + 5] |= DIRECTION_FLAG;
            }
          } else {
            // .notStraight2 ($FA2C..$FA80)
            const limitX = (this.ram[ZP.PF_State] & ISLAND_FLAG) !== 0 ? 10 : 13;
            if (limitX < this.ram[ZP.maxId]) {
              // Carry = 0: TYA; SBC #ID_SHIP-1 -> objIdY - ID_SHIP
              const diffShip = (objIdY - ID_SHIP) & 0xFF;
              if (diffShip === 0) {
                this.ram[ZP.State1Lst + 5] = 0;
                objIdY = ID_HELI1;
              }
            }

            // .spaceOk ($FA40)
            let aPos = (this.ram[ZP.maxId] << 2) & 0xFF;
            let goContPos = false;
            let goSkipNeg = false;
            let carryFlag = 0;

            if (aPos !== 0 && (this.ram[ZP.PF_State] & ISLAND_FLAG) !== 0) {
              // Position object outside island ($FA4A)
              const sum81 = (aPos ^ 0xFF) + 81;
              aPos = sum81 & 0xFF;
              carryFlag = sum81 > 0xFF ? 1 : 0;
              if ((this.ram[ZP.randomLo] & 0x80) === 0) {
                goSkipNeg = true;
              } else {
                aPos = ((aPos ^ 0xFF) + 160 + carryFlag) & 0xFF;
                goContPos = true;
              }
            } else {
              // .posSomewhere ($FA58)
              const sum16 = aPos + 16;
              aPos = sum16 & 0xFF;
              carryFlag = sum16 > 0xFF ? 1 : 0;
              if ((this.ram[ZP.randomLo] & 0x80) === 0) {
                goContPos = true;
              } else {
                // .doNeg ($FA65)
                const sum161 = (aPos ^ 0xFF) + 161 + carryFlag;
                aPos = sum161 & 0xFF;
                carryFlag = sum161 > 0xFF ? 1 : 0;
                goSkipNeg = true;
              }
            }

            if (goContPos) {
              // .contPos ($FA5E)
              objPosA = (aPos + 2 + this.ram[ZP.valleyWidth]) & 0xFF;
            } else if (goSkipNeg) {
              // .skipNeg ($FA69)
              const isFuelCarry = objIdY >= ID_FUEL ? 1 : 0;
              aPos = (aPos - 9 - (1 - isFuelCarry)) & 0xFF;
              aPos = (aPos - this.ram[ZP.valleyWidth]) & 0xFF;
              if (this.ram[ZP.State1Lst + 5] !== 0) {
                aPos = (aPos - 10) & 0xFF;
              }
              objPosA = aPos;
              // .invertDirection ($FA75)
              if (objIdY !== ID_FUEL) {
                this.ram[ZP.State1Lst + 5] |= DIRECTION_FLAG;
              }
            }
          }
        }
      }

      // .endNewShape ($FA81)
      this.ram[ZP.Shape1IdLst + 5] = objIdY;
      const { coarse, fine, temp2 } = calcPosX(objPosA);
      this.ram[ZP.temp2] = temp2;
      this.ram[ZP.XPos1Lst + 5] = coarse;
      this.ram[ZP.State1Lst + 5] = (this.ram[ZP.State1Lst + 5] | fine) & 0xFF;
    }
  }

  /**
   * Advance the game by exactly 1 NTSC frame (1/60s):
   * 1. MainLoop prep + 160-scanline DisplayKernel
   * 2. Status bar DisplayState + final block collision check
   * 3. VBLANK game update, sound synthesis registers, switches, and procedural generation
   */
  stepFrame() {
    this.runMainLoopAndKernel();
    this.runDisplayState();
    this.runVBlankLogic();
    this.frameCountTotal++;
  }

  /**
   * Decode current score from scorePtr1 (or scorePtr2) into a human-readable string
   */
  getScoreString(whichPlayer = 1) {
    const baseAddr = whichPlayer === 1 ? ZP.scorePtr1 : ZP.scorePtr2;
    let out = '';
    for (let i = 0; i <= 10; i += 2) {
      const ptr = this.ram[baseAddr + i];
      if (ptr === PTR_SPACE) {
        out += ' ';
      } else if (ptr === PTR_MAXOUT) {
        out += '!';
      } else if (ptr <= PTR_NINE && (ptr & 7) === 0) {
        out += String(ptr >>> 3);
      } else {
        out += '?';
      }
    }
    return out;
  }

  /**
   * Decode remaining extra lives for active player
   */
  getLivesCount() {
    const pIdx = this.ram[ZP.player] & 1;
    const pool = this.extraLivesPool[pIdx] || 0;
    const lp = this.ram[ZP.livesPtr];
    if (lp === PTR_SPACE || lp === PTR_COPYRIGHT0) return 0;
    if (lp <= PTR_NINE && (lp & 7) === 0) return (lp >>> 3) + pool;
    return 0;
  }

  /**
   * Get structured snapshot of game telemetry for UI / tests
   */
  getStatusSnapshot() {
    const gm = this.ram[ZP.gameMode];
    let stateLabel = 'RUNNING';
    if ((gm & 0x80) !== 0) {
      stateLabel = gm === 0xFF ? 'GAME OVER' : 'CRASHED';
    } else if (gm === INTRO_SCROLL) {
      stateLabel = 'READY';
    } else if (gm > 0) {
      stateLabel = 'INTRO SCROLL';
    }

    return {
      frameCountTotal: this.frameCountTotal,
      gameVariation: this.ram[ZP.gameVariation] + 1, // 1 or 2 players
      activePlayer: this.ram[ZP.player] + 1,         // Player 1 or 2
      level: this.ram[ZP.level],
      sectionBlock: this.ram[ZP.sectionBlock],
      lives: this.getLivesCount(),
      startingLives: this.startingLives,
      scoreP1: this.getScoreString(1).trim() || '0',
      scoreP2: this.getScoreString(2).trim() || '0',
      fuelPercent: Math.round((this.ram[ZP.fuelHi] / 255) * 100),
      playerX: this.ram[ZP.playerX],
      speedY: this.ram[ZP.speedY],
      missileY: this.ram[ZP.missileY],
      gameMode: gm,
      stateLabel,
      guidedMissiles: !(this.ram[ZP.player] === 0 ? this.inputState.p0ProDifficulty : this.inputState.p1ProDifficulty),
      colorMode: this.inputState.colorMode,
      audio: {
        audc0: this.tia.audc0,
        audf0: this.tia.audf0,
        audv0: this.tia.audv0,
        audc1: this.tia.audc1,
        audf1: this.tia.audf1,
        audv1: this.tia.audv1
      }
    };
  }
}
