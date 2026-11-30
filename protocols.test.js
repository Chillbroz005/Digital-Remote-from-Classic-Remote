import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeFrame, profiles, sweepCarriers } from './protocols.js';

const settings = { temp: 24, mode: 'Cool', fan: 'Auto', swing: 'Off' };
const time = new Date(2026, 0, 1, 12, 34);
const hex = (bytes) => Buffer.from(bytes).toString('hex');

test('Magicool 112-bit matches the upstream captured frame layout', () => {
  const state = { ...settings, temp: 25, swing: 'Full' };
  const on = makeFrame(profiles.magicool, state, 'On');
  const off = makeFrame(profiles.magicool, state, 'Off');
  assert.equal(hex(on.raw), '574c5000002423063800000c0084');
  assert.equal(hex(off.raw), '574c5000002023063800000c0080');
  assert.equal(on.pattern.length, 228);
  assert.deepEqual(on.pattern.slice(0, 10), [3346, 1350, 580, 1064, 580, 1064, 580, 1064, 580, 320]);
});

test('Magicool2 120-bit matches upstream captured on and off frames', () => {
  const state = { ...settings, fan: 'High', swing: 'Pos1' };
  const on = makeFrame(profiles.magicool2, state, 'On');
  const off = makeFrame(profiles.magicool2, state, 'Off');
  assert.equal(hex(on.raw), '56740000210600000000000000001f');
  assert.equal(hex(off.raw), '5674000021c0000000000000000025');
  assert.equal(on.pattern.length, 244);
  assert.deepEqual(on.pattern.slice(0, 6), [8514, 4240, 550, 540, 550, 1650]);
});

test('168-bit frames retain three sections and only toggle power on request', () => {
  for (const id of ['dg11j13a', 'dg11j191']) {
    const profile = profiles[id];
    const toggle = makeFrame(profile, settings, 'Power', time);
    const fan = makeFrame(profile, { ...settings, fan: 'High' }, 'FanSpeed', time);
    assert.equal(toggle.raw.length, 21);
    assert.equal(toggle.raw[2], 4);
    assert.equal(toggle.raw[15], 1);
    assert.equal(fan.raw[2], 1);
    assert.equal(fan.raw[15], 0x11);
    assert.equal(fan.raw[18], id === 'dg11j191' ? 8 : 0);
    assert.equal(fan.raw[13], fan.raw.slice(2, 12).reduce((xor, byte) => xor ^ byte, 0));
    assert.equal(fan.raw[20], fan.raw.slice(14, 20).reduce((xor, byte) => xor ^ byte, 0));
    assert.deepEqual(toggle.pattern.slice(0, 4), [8950, 4484, 597, 1649]);
    assert.equal(toggle.pattern[99], 7920);
    assert.equal(toggle.pattern[229], 7920);
    assert.equal(toggle.pattern.length, 344);
  }
});

test('168-bit timer commands carry the phone clock and independent schedules', () => {
  const profile = profiles.dg11j13a;
  const state = { ...settings, onTimer: 0, offTimer: 23 * 60 + 59 };
  const on = makeFrame(profile, state, 'OnTimer', time).raw;
  assert.deepEqual([...on.slice(6, 12)], [0x8c, 0xa2, 23, 0xbb, 0, 0]);
  assert.equal(on[15], 0x05);
  const cancel = makeFrame(profile, { ...state, offTimer: null }, 'OffTimer', time).raw;
  assert.deepEqual([...cancel.slice(6, 12)], [0x8c, 34, 0, 0x80, 0, 0]);
  assert.equal(cancel[15], 0x1d);
  assert.equal(cancel[2] & 4, 0);
});

test('alternate 112-bit test replays the published on/off bytes with the tuned pulse timings', () => {
  const profile = profiles.magicool2193;
  const on = makeFrame(profile, { ...settings, ...profile.testSettings.On }, 'On');
  const off = makeFrame(profile, { ...settings, ...profile.testSettings.Off }, 'Off');
  assert.equal(hex(on.raw), '574c500000242307380000000079');
  assert.equal(hex(off.raw), '574c5000002023073d000000007a');
  assert.deepEqual(on.pattern.slice(0, 10), [3370, 1365, 580, 1003, 580, 1003, 580, 1003, 580, 250]);
  assert.equal(on.pattern.length, 227);
  assert.equal(on.pattern.at(-1), 600);
});

test('carrier sweep filters a 500 Hz grid by the reported ranges', () => {
  assert.equal(sweepCarriers([]).length, 13);
  assert.deepEqual(sweepCarriers([[36600, 37500], [38000, 38000]]), [37000, 37500, 38000]);
  assert.deepEqual(sweepCarriers([[43000, 50000]]), []);
});
