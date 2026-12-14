import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const ROM_PATH = path.join(ROOT_DIR, 'reference', 'river-raid-wiz-main', 'baserom.a26');
const OUT_PATH = path.join(ROOT_DIR, 'src', 'rom-data.js');

const EXPECTED_SHA1 = '40329780402f8247f294fe884ffc56cc3da0c62d';
const ROM_BASE = 0xF000;
const ROM_SIZE = 4096;

function readRom() {
  if (!fs.existsSync(ROM_PATH)) {
    throw new Error(`ROM file not found at ${ROM_PATH}`);
  }
  const buf = fs.readFileSync(ROM_PATH);
  if (buf.length !== ROM_SIZE) {
    throw new Error(`Expected ${ROM_SIZE}-byte ROM, got ${buf.length}`);
  }
  const sha1 = crypto.createHash('sha1').update(buf).digest('hex');
  if (sha1 !== EXPECTED_SHA1) {
    throw new Error(`ROM SHA-1 mismatch: expected ${EXPECTED_SHA1}, got ${sha1}`);
  }
  return { buf, sha1 };
}

function sliceRom(buf, startAddr, length) {
  const offset = startAddr - ROM_BASE;
  return Array.from(buf.subarray(offset, offset + length));
}

function formatByteArray(arr, perLine = 16) {
  const lines = [];
  for (let i = 0; i < arr.length; i += perLine) {
    const chunk = arr.slice(i, i + perLine).map((b) => `0x${b.toString(16).toUpperCase().padStart(2, '0')}`);
    lines.push(`  ${chunk.join(', ')}`);
  }
  return `[\n${lines.join(',\n')}\n]`;
}

// Standard Stella Atari 2600 NTSC TIA 128-color palette (even indices 0x00..0xFE)
const NTSC_PALETTE_128 = [
  '#000000', '#404040', '#6C6C6C', '#909090', '#B0B0B0', '#C8C8C8', '#DCDCDC', '#ECECEC',
  '#444400', '#646410', '#848424', '#A0A034', '#B8B840', '#D0D050', '#E8E85C', '#FCFC68',
  '#702800', '#844414', '#985C28', '#AC783C', '#BC8C4C', '#CCA05C', '#DCB468', '#ECC878',
  '#841800', '#983018', '#AC482C', '#BC5C40', '#CC7050', '#DC8460', '#EC9870', '#FCAC80',
  '#880000', '#9C1C1C', '#B03434', '#C04848', '#D05C5C', '#E07070', '#F08484', '#FC9898',
  '#78005C', '#8C1C70', '#A03484', '#B44898', '#C45CA8', '#D470B8', '#E484C8', '#F498D8',
  '#480078', '#5C1C8C', '#7034A0', '#8448B4', '#985CC4', '#AC70D4', '#C084E4', '#D498F4',
  '#140084', '#2C1C98', '#4434AC', '#5848BC', '#6C5CCC', '#8070DC', '#9484EC', '#A898FC',
  '#000088', '#1C209C', '#3840B0', '#505CC0', '#6874D0', '#7C8CE0', '#90A4EC', '#A4B8FC',
  '#00187C', '#1C3890', '#3854A8', '#5070BC', '#6888CC', '#7C9CDC', '#90B4EC', '#A4C8FC',
  '#002C5C', '#1C4C74', '#38688C', '#5084A4', '#689CB8', '#7CB4CC', '#90CCE0', '#A4E0F4',
  '#003C2C', '#1C5C48', '#387C64', '#509C80', '#68B498', '#7CCCB0', '#90E4C8', '#A4FCDC',
  '#003C00', '#1C5C1C', '#387C38', '#509C50', '#68B468', '#7CCC7C', '#90E490', '#A4FCA4',
  '#143800', '#2C5810', '#447820', '#5C9430', '#74B040', '#8CC850', '#A4E060', '#BCF470',
  '#2C3000', '#444C0C', '#5C6818', '#748424', '#8C9C30', '#A4B43C', '#BCCC48', '#D4E454',
  '#442800', '#5C400C', '#745818', '#8C7024', '#A48830', '#BC9C3C', '#D4B448', '#ECCC54'
];

function generate() {
  const { buf, sha1 } = readRom();

  // Extract full $FB00..$FFFF data pages (1280 bytes) plus specific named tables with exact addresses
  const pageFB = sliceRom(buf, 0xFB00, 256);
  const pageFC = sliceRom(buf, 0xFC00, 256);
  const pageFD = sliceRom(buf, 0xFD00, 256);
  const pageFE = sliceRom(buf, 0xFE00, 256);
  const pageFF = sliceRom(buf, 0xFF00, 256);

  const tables = {
    // $FB00..$FB4F: Digits Zero..Nine (10 * 8 bytes)
    digits: sliceRom(buf, 0xFB00, 80),
    // $FB50..$FB57: MaxOut ('!')
    maxOut: sliceRom(buf, 0xFB50, 8),
    // $FB58..$FB67: Space (shares 7 zero bytes with Copyright0) & Copyright0..5 ($FB59..$FBB6)
    copyright0: sliceRom(buf, 0xFB59, 15),
    copyright1: sliceRom(buf, 0xFB68, 16),
    copyright2: sliceRom(buf, 0xFB78, 16),
    copyright3: sliceRom(buf, 0xFB88, 16),
    copyright4: sliceRom(buf, 0xFB98, 16),
    copyright5: sliceRom(buf, 0xFBA8, 15),
    // $FBB7..$FBBA: PageFlagTab
    pageFlagTab: sliceRom(buf, 0xFBB7, 4),
    // $FBBB..$FBC5: shapePtr1bTab (11 bytes)
    shapePtr1bTab: sliceRom(buf, 0xFBBB, 11),
    // $FBC6..$FBD4: ShapePosTab (15 bytes)
    shapePosTab: sliceRom(buf, 0xFBC6, 15),
    // $FBEF..$FBF8: JmpHiTab (10 bytes)
    jmpHiTab: sliceRom(buf, 0xFBEF, 10),
    // $FBF9..$FBFF: AnimateIdTab (7 bytes)
    animateIdTab: sliceRom(buf, 0xFBF9, 7),
    // $FCBC..$FCCD: JetStraight (18 bytes)
    jetStraight: sliceRom(buf, 0xFCBC, 18),
    // $FCCE..$FCDF: JetMove (18 bytes)
    jetMove: sliceRom(buf, 0xFCCE, 18),
    // $FCE0..$FCF0: JetExplode (17 bytes, 18th byte shared with BankPtrTab[0] = $00)
    jetExplode: sliceRom(buf, 0xFCE0, 18),
    // $FCF1..$FCFF: BankPtrTab (15 bytes)
    bankPtrTab: sliceRom(buf, 0xFCF1, 15),
    // $FDB1..$FDD7: InitTab (39 bytes)
    initTab: sliceRom(buf, 0xFDB1, 39),
    // $FDF6..$FDFF: JmpLoTab (10 bytes)
    jmpLoTab: sliceRom(buf, 0xFDF6, 10),
    // $FE00..$FE47: FuelTab0..4
    fuelTab0: sliceRom(buf, 0xFE00, 15),
    fuelTab1: sliceRom(buf, 0xFE0F, 15),
    fuelTab2: sliceRom(buf, 0xFE1D, 15),
    fuelTab3: sliceRom(buf, 0xFE2B, 15),
    fuelTab4: sliceRom(buf, 0xFE39, 15),
    // $FE48..$FE56: ENABLTab (11 bytes + 4 shared 0 bytes from ScoreTab = 15 bytes)
    enablTab: sliceRom(buf, 0xFE48, 15),
    // $FE53..$FE5D: ScoreTab (11 bytes)
    scoreTab: sliceRom(buf, 0xFE53, 11),
    // $FF23..$FF2D: ColorPtrTab (11 bytes)
    colorPtrTab: sliceRom(buf, 0xFF23, 11),
    // $FFB3..$FFBF: RoadColorTab (11 bytes + 2 shared bytes with VolumeTab = 13 bytes)
    roadColorTab: sliceRom(buf, 0xFFB3, 13),
    // $FFBE..$FFC1: VolumeTab (2 bytes + 2 shared bytes with EnemyIdTab = 4 bytes)
    volumeTab: sliceRom(buf, 0xFFBE, 4),
    // $FFC0..$FFC7: EnemyIdTab (8 bytes)
    enemyIdTab: sliceRom(buf, 0xFFC0, 8),
    // $FFC8..$FFD2: shapePtr1aTab (11 bytes)
    shapePtr1aTab: sliceRom(buf, 0xFFC8, 11),
    // $FFF7..$FFFC: ColorTab (5 bytes + 1 byte shared with START low byte = 6 bytes)
    colorTab: sliceRom(buf, 0xFFF7, 6)
  };

  const out = `// AUTO-GENERATED by scripts/generate-rom-data.js from reference/river-raid-wiz-main/baserom.a26
// Source ROM SHA-1: ${sha1} (Atari 2600 River Raid NTSC 4K Cartridge ROM, $F000-$FFFF)
// Do not edit manually. Run "npm run generate" to regenerate.

export const ROM_METADATA = {
  sha1: '${sha1}',
  baseAddress: 0xF000,
  size: 4096
};

// ROM pages $FB00..$FFFF used by display kernel, playfield patterns, sprites, and color pointers
export const ROM_PAGE_FB = new Uint8Array(${formatByteArray(pageFB)});
export const ROM_PAGE_FC = new Uint8Array(${formatByteArray(pageFC)});
export const ROM_PAGE_FD = new Uint8Array(${formatByteArray(pageFD)});
export const ROM_PAGE_FE = new Uint8Array(${formatByteArray(pageFE)});
export const ROM_PAGE_FF = new Uint8Array(${formatByteArray(pageFF)});

// Playfield pattern low-pointer table at $FCF1..$FCFF
export const BANK_PTR_TAB = new Uint8Array(${formatByteArray(tables.bankPtrTab)});

// Island page flag lookup table at $FBB7..$FBBA
export const PAGE_FLAG_TAB = new Uint8Array(${formatByteArray(tables.pageFlagTab)});

// Object interlaced shape low-pointer tables at $FFC8..$FFD2 (A) and $FBBB..$FBC5 (B)
export const SHAPE_PTR_1A_TAB = new Uint8Array(${formatByteArray(tables.shapePtr1aTab)});
export const SHAPE_PTR_1B_TAB = new Uint8Array(${formatByteArray(tables.shapePtr1bTab)});

// Object color low-pointer table at $FF23..$FF2D
export const COLOR_PTR_TAB = new Uint8Array(${formatByteArray(tables.colorPtrTab)});

// House non-straight X-position table at $FBC6..$FBD4
export const SHAPE_POS_TAB = new Uint8Array(${formatByteArray(tables.shapePosTab)});

// Explosion and helicopter animation transition table at $FBF9..$FBFF
export const ANIMATE_ID_TAB = new Uint8Array(${formatByteArray(tables.animateIdTab)});

// Game initialization table at $FDB1..$FDD7 (39 bytes copied to $A6..$CC)
export const INIT_TAB = new Uint8Array(${formatByteArray(tables.initTab)});

// Kernel entrypoint jump tables at $FBEF..$FBF8 (hi) and $FDF6..$FDFF (lo)
export const JMP_HI_TAB = new Uint8Array(${formatByteArray(tables.jmpHiTab)});
export const JMP_LO_TAB = new Uint8Array(${formatByteArray(tables.jmpLoTab)});

// Fuel gauge bitmaps at $FE00..$FE47 and Ball enable table at $FE48..$FE56
export const FUEL_TAB_0 = new Uint8Array(${formatByteArray(tables.fuelTab0)});
export const FUEL_TAB_1 = new Uint8Array(${formatByteArray(tables.fuelTab1)});
export const FUEL_TAB_2 = new Uint8Array(${formatByteArray(tables.fuelTab2)});
export const FUEL_TAB_3 = new Uint8Array(${formatByteArray(tables.fuelTab3)});
export const FUEL_TAB_4 = new Uint8Array(${formatByteArray(tables.fuelTab4)});
export const ENABL_TAB = new Uint8Array(${formatByteArray(tables.enablTab)});

// Object score value table at $FE53..$FE5D (bit 7 = *100, bits 0..6 = DIGIT_H * n)
export const SCORE_TAB = new Uint8Array(${formatByteArray(tables.scoreTab)});

// Road scanline color table at $FFB3..$FFBF (13 bytes, last 2 shared with VolumeTab)
export const ROAD_COLOR_TAB = new Uint8Array(${formatByteArray(tables.roadColorTab)});

// Jet engine sound volume table at $FFBE..$FFC1 (4 bytes, last 2 shared with EnemyIdTab)
export const VOLUME_TAB = new Uint8Array(${formatByteArray(tables.volumeTab)});

// Random enemy type table at $FFC0..$FFC7 (8 bytes)
export const ENEMY_ID_TAB = new Uint8Array(${formatByteArray(tables.enemyIdTab)});

// Initial TIA/RAM color setup table at $FFF7..$FFFC (6 bytes, 6th byte is low byte of START = $00)
export const COLOR_TAB = new Uint8Array(${formatByteArray(tables.colorTab)});

// Player jet sprites at $FCBC (JetStraight), $FCCE (JetMove), $FCE0 (JetExplode)
export const JET_STRAIGHT = new Uint8Array(${formatByteArray(tables.jetStraight)});
export const JET_MOVE = new Uint8Array(${formatByteArray(tables.jetMove)});
export const JET_EXPLODE = new Uint8Array(${formatByteArray(tables.jetExplode)});

// ROM page lookup helper for $FB00..$FFFF
export function readRomByte(addr) {
  const page = (addr >>> 8) & 0xFF;
  const offset = addr & 0xFF;
  switch (page) {
    case 0xFB: return ROM_PAGE_FB[offset];
    case 0xFC: return ROM_PAGE_FC[offset];
    case 0xFD: return ROM_PAGE_FD[offset];
    case 0xFE: return ROM_PAGE_FE[offset];
    case 0xFF: return ROM_PAGE_FF[offset];
    default: return 0;
  }
}

// Atari 2600 NTSC 128-color palette (indexed by (tiaColor >>> 1) & 0x7F)
export const NTSC_PALETTE = ${JSON.stringify(NTSC_PALETTE_128, null, 2)};

// Convert TIA 8-bit color value to [R, G, B]
export const NTSC_RGB = NTSC_PALETTE.map((hex) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16)
]);

export function tiaColorToRgb(colorByte) {
  return NTSC_RGB[(colorByte >>> 1) & 0x7F];
}

export function tiaColorToHex(colorByte) {
  return NTSC_PALETTE[(colorByte >>> 1) & 0x7F];
}
`;

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, out, 'utf8');
  console.log(`Generated ${ path.relative(ROOT_DIR, OUT_PATH) } from baserom.a26 (SHA-1: ${sha1})`);
}

generate();
