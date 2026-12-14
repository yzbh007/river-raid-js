import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

import {
  RiverRaidGame,
  ZP,
  SCREEN_WIDTH,
  SCREEN_HEIGHT,
  BLUE,
  GREEN,
  PF_COLOR_FLAG,
  YELLOW,
  GREY,
  INTRO_SCROLL
} from '../src/game-core.js';
import { renderFrameToRgba } from '../src/renderer.js';
import { TiaAudioSynth } from '../src/tia-audio.js';
import { InputController } from '../src/input.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function checkProjectFiles() {
  const requiredFiles = [
    'package.json',
    'index.html',
    'styles.css',
    'src/rom-data.js',
    'src/game-core.js',
    'src/renderer.js',
    'src/tia-audio.js',
    'src/input.js',
    'src/main.js',
    'scripts/generate-rom-data.js',
    'scripts/smoke-check.js',
    'scripts/verify-rom.js'
  ];

  for (const rel of requiredFiles) {
    const full = path.join(ROOT_DIR, rel);
    assert.ok(fs.existsSync(full), `Required file exists: ${rel}`);
  }
  console.log('✓ All project files present');
}

function checkGameAndRendering() {
  const game = new RiverRaidGame();
  const input = new InputController(game);
  const audio = new TiaAudioSynth();

  // Step 80 frames to reach attract mode
  for (let i = 0; i < 80; i++) {
    game.stepFrame();
  }
  assert.equal(game.ram[ZP.gameMode], 0xFF, 'Attract mode reached after 80 frames');

  // Verify framebuffer contains river (BLUE), banks (LIGHT_GREEN), player jet (YELLOW), and status bar (GREY)
  const colorCounts = new Map();
  for (let i = 0; i < game.frameBuffer.length; i++) {
    const c = game.frameBuffer[i];
    colorCounts.set(c, (colorCounts.get(c) || 0) + 1);
  }
  assert.ok((colorCounts.get(BLUE) || 0) > 1000, 'Framebuffer renders river water (BLUE)');
  assert.ok((colorCounts.get(GREEN | PF_COLOR_FLAG) || 0) > 1000, 'Framebuffer renders river banks (GREEN | PF_COLOR_FLAG)');
  assert.ok((colorCounts.get(YELLOW) || 0) > 20, 'Framebuffer renders player jet & score (YELLOW)');
  assert.ok((colorCounts.get(GREY) || 0) > 1000, 'Framebuffer renders status panel background (GREY)');

  // Test RGBA conversion
  const rgba = new Uint8ClampedArray(SCREEN_WIDTH * SCREEN_HEIGHT * 4);
  renderFrameToRgba(game.frameBuffer, rgba);
  assert.equal(rgba[3], 255, 'RGBA alpha channel is opaque');

  // Trigger Reset via InputController and advance to INTRO_SCROLL
  input.handleKeyDown('KeyR');
  input.syncBeforeFrame();
  game.stepFrame();
  input.handleKeyUp('KeyR');

  for (let i = 0; i < 82; i++) {
    input.syncBeforeFrame();
    game.stepFrame();
  }
  assert.equal(game.ram[ZP.gameMode], INTRO_SCROLL, 'Reset scroll reaches INTRO_SCROLL (48)');

  // Launch and fire missile via Space key
  input.handleKeyDown('Space');
  input.syncBeforeFrame();
  game.stepFrame();
  assert.equal(game.ram[ZP.gameMode], 0, 'Space key launches jet into active gameplay');

  // Verify 30-lives mode toggle
  assert.equal(game.getLivesCount(), 3, 'Default mode grants 3 lives');
  game.setStartingLives(30);
  assert.equal(game.getLivesCount(), 30, '30-lives mode grants 30 lives');
  game.setStartingLives(3);
  assert.equal(game.getLivesCount(), 3, 'Switching back to 3-lives mode restores 3 lives');

  // Step 5 frames so missile fires and engine/missile audio are active
  for (let i = 0; i < 5; i++) {
    input.syncBeforeFrame();
    game.stepFrame();
  }
  assert.ok(game.ram[ZP.missileY] < 160, 'Player missile is active in flight');

  // Check TIA audio synthesis
  audio.updateFromTia(game.tia);
  const samples = new Float32Array(512);
  audio.synthesizeSamples(samples, 44100);
  const maxAmp = samples.reduce((acc, v) => Math.max(acc, Math.abs(v)), 0);
  assert.ok(maxAmp > 0.05, 'TIA synthesizer produces audible waveform when sound registers are active');

  audio.setMuted(true);
  audio.synthesizeSamples(samples, 44100);
  const mutedMax = samples.reduce((acc, v) => Math.max(acc, Math.abs(v)), 0);
  assert.equal(mutedMax, 0, 'TIA synthesizer outputs silence when muted');

  console.log('✓ Core gameplay, framebuffer rendering, input controller, and TIA audio synthesis verified');
}

function main() {
  checkProjectFiles();
  checkGameAndRendering();
  console.log('SMOKE CHECK PASSED.');
}

main();
