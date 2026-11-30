import { profiles, carrierHz, makeFrame } from './protocols.js';

const $ = (id) => document.getElementById(id);
const bridge = window.IR;
const settings = Object.fromEntries(Object.entries(profiles).map(([id, profile]) => [
  id, {
    temp: 24, mode: 'Cool', fan: 'Auto', swing: Object.keys(profile.swings)[0],
    onTimer: null, offTimer: null,
  },
]));
const currentId = () => $('profile').value;

function transmit(id, state, action, label) {
  const profile = profiles[id];
  try {
    const { raw, pattern } = makeFrame(profile, state, action);
    const hex = Array.from(raw, (byte) => byte.toString(16).padStart(2, '0')).join(' ');
    const duration = pattern.reduce((sum, pulse) => sum + pulse, 0);
    $('frame').textContent = [
      profile.label + ' / ' + label,
      carrierHz + ' Hz · ' + pattern.length + ' durations · ' + (duration / 1000).toFixed(1) + ' ms',
      'Header ' + pattern[0] + ' / ' + pattern[1] + ' µs',
      hex,
    ].join('\n');
    const error = bridge ? bridge.send(carrierHz, JSON.stringify(pattern)) : 'Android IR bridge unavailable';
    $('status').textContent = error || 'Android transmit returned successfully. Check the AC response.';
    return !error;
  } catch (error) {
    $('status').textContent = String(error);
    return false;
  }
}

function addButton(container, label, click) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.addEventListener('click', click);
  container.append(button);
}

function selectOptions(select, keys, value) {
  select.replaceChildren(...keys.map((key) => new Option(key, key)));
  select.value = value;
}

for (const [id, profile] of Object.entries(profiles)) {
  $('profile').add(new Option(profile.label, id));
  const row = document.createElement('div');
  const heading = document.createElement('h3');
  heading.textContent = profile.label;
  const buttons = document.createElement('div');
  buttons.className = 'buttons';
  row.append(heading, buttons);
  const test = (action, label) => {
    const state = {
      temp: 24, mode: 'Cool', fan: 'Auto', swing: Object.keys(profile.swings)[0],
      ...profile.testSettings?.[action],
    };
    transmit(id, state, action, label);
  };
  if (profile.timer) {
    addButton(buttons, 'Test power toggle', () => test('Power', 'Power toggle'));
  } else {
    addButton(buttons, 'Test on · 24 °C', () => test('On', 'Power on'));
    addButton(buttons, 'Test off', () => test('Off', 'Power off'));
  }
  $('tests').append(row);
}

function render(resetTimerInputs = false) {
  const profile = profiles[currentId()];
  const state = settings[currentId()];
  $('temp').textContent = state.temp + ' °C';
  $('minus').disabled = state.temp <= profile.min;
  $('plus').disabled = state.temp >= profile.max;
  selectOptions($('mode'), Object.keys(profile.modes), state.mode);
  selectOptions($('fan'), Object.keys(profile.fans), state.fan);
  selectOptions($('swing'), Object.keys(profile.swings), state.swing);
  $('setPower').hidden = profile.timer === true;
  $('toggle').hidden = !profile.timer;
  $('timerControls').hidden = !profile.timer;
  $('timerUnavailable').hidden = profile.timer === true;
  for (const kind of ['on', 'off']) {
    const minutes = state[kind + 'Timer'];
    const time = minutes == null ? '' : [Math.floor(minutes / 60), minutes % 60]
      .map((value) => String(value).padStart(2, '0')).join(':');
    if (resetTimerInputs) $(kind + 'Time').value = time;
    $(kind + 'TimerState').textContent = time ? 'Last sent: ' + time : 'No timer set in this session';
  }
}

function update(action, label, changes = {}) {
  const id = currentId();
  const state = { ...settings[id], ...changes };
  if (transmit(id, state, action, label)) settings[id] = state;
  render();
}

$('profile').addEventListener('change', () => render(true));
$('powerOn').onclick = () => update('On', 'Power on');
$('powerOff').onclick = () => update('Off', 'Power off');
$('toggle').onclick = () => update('Power', 'Power toggle');
$('minus').onclick = () => update('Temp', 'Temperature down', { temp: settings[currentId()].temp - 1 });
$('plus').onclick = () => update('Temp', 'Temperature up', { temp: settings[currentId()].temp + 1 });
for (const [field, action] of [['mode', 'Mode'], ['fan', 'FanSpeed'], ['swing', 'Swing']]) {
  $(field).onchange = () => update(action, field + ' · ' + $(field).value, { [field]: $(field).value });
}
for (const [kind, action] of [['on', 'OnTimer'], ['off', 'OffTimer']]) {
  $(kind + 'Set').onclick = () => {
    const input = $(kind + 'Time');
    if (!input.reportValidity()) return;
    const [hours, minutes] = input.value.split(':').map(Number);
    update(action, 'Set ' + kind + ' timer', { [kind + 'Timer']: hours * 60 + minutes });
  };
  $(kind + 'Cancel').onclick = () => {
    update(action, 'Cancel ' + kind + ' timer', { [kind + 'Timer']: null });
    if (settings[currentId()][kind + 'Timer'] == null) $(kind + 'Time').value = '';
  };
}

$('hardware').textContent = bridge ? bridge.diagnostics() : 'Android IR bridge unavailable';
render();

$('status').textContent = 'Ready. Point the phone at the AC and try one test at a time.';
