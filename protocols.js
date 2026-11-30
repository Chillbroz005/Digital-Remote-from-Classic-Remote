import {
  buildWhirlpoolMagicoolRaw, encodeWhirlpoolMagicoolRaw,
  WhirlpoolMagicoolMode as Mode112, WhirlpoolMagicoolFan as Fan112, WhirlpoolMagicoolSwing as Swing112,
  buildWhirlpoolMagicool2Raw, encodeWhirlpoolMagicool2Raw,
  WhirlpoolMagicool2Mode as Mode120, WhirlpoolMagicool2Fan as Fan120, WhirlpoolMagicool2Swing as Swing120,
  buildWhirlpoolAcRaw, encodeWhirlpoolAcRaw,
  WhirlpoolAcMode as Mode168, WhirlpoolAcFan as Fan168, WhirlpoolAcModel, WhirlpoolAcCommand,
} from 'irtxrx';

const magicool = {
  min: 16, max: 30,
  modes: Mode112, fans: Fan112, swings: Swing112,
  build: buildWhirlpoolMagicoolRaw, encode: encodeWhirlpoolMagicoolRaw,
};

// Timings reported working by the author of IRremoteESP8266 discussion #2193.
// The author's published captures use zero in both remote state bytes.
function encodeMagicool2193(raw) {
  const pattern = [3370, 1365];
  for (const byte of raw) {
    for (let bit = 0; bit < 8; bit++) {
      pattern.push(580, byte & (1 << bit) ? 1003 : 250);
    }
  }
  pattern.push(600);
  return pattern;
}

const standard = {
  modes: Mode168, fans: Fan168, swings: { Off: false, Full: true },
  timer: true, build: buildWhirlpoolAcRaw, encode: encodeWhirlpoolAcRaw,
};

export const profiles = {
  magicool: {
    ...magicool, label: 'Magicool · 112-bit',
  },
  magicool2193: {
    ...magicool, label: 'Magicool · 112-bit · alternate timing',
    build: (state) => buildWhirlpoolMagicoolRaw({ ...state, remoteState: 0 }),
    encode: encodeMagicool2193,
    testSettings: { On: { swing: 'Full' }, Off: { swing: 'Full', fan: 'High' } },
  },
  magicool2: {
    label: 'Magicool2 · 120-bit', min: 16, max: 30,
    modes: Mode120, fans: Fan120, swings: Swing120,
    build: buildWhirlpoolMagicool2Raw, encode: encodeWhirlpoolMagicool2Raw,
  },
  dg11j13a: {
    ...standard, label: 'Whirlpool · 168-bit · DG11J1-3A', min: 18, max: 32,
    model: WhirlpoolAcModel.DG11J13A,
  },
  dg11j191: {
    ...standard, label: 'Whirlpool · 168-bit · DG11J1-91', min: 16, max: 30,
    model: WhirlpoolAcModel.DG11J191,
  },
};

export const carrierHz = 38000;

export function sweepCarriers(ranges) {
  const frequencies = [];
  for (let hz = 36000; hz <= 42000; hz += 500) {
    if (!ranges.length || ranges.some(([min, max]) => hz >= min && hz <= max)) {
      frequencies.push(hz);
    }
  }
  return frequencies;
}

export function makeFrame(profile, settings, action, date = new Date()) {
  const state = {
    temp: settings.temp,
    mode: profile.modes[settings.mode],
    fan: profile.fans[settings.fan],
    swing: profile.swings[settings.swing],
  };

  if (profile.timer) {
    Object.assign(state, {
      model: profile.model,
      powerToggle: action === 'Power',
      command: WhirlpoolAcCommand[action],
      clock: date.getHours() * 60 + date.getMinutes(),
      onTimer: settings.onTimer ?? 0,
      onTimerEnabled: settings.onTimer != null,
      offTimer: settings.offTimer ?? 0,
      offTimerEnabled: settings.offTimer != null,
    });
  } else {
    state.power = action !== 'Off';
  }

  const raw = profile.build(state);
  return { raw, pattern: profile.encode(raw) };
}
