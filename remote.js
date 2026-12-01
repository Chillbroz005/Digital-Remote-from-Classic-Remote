import { profiles, carrierHz, makeFrame, sweepCarriers } from './protocols.js';

import { candidatesForResearch, shapePattern, rawPattern } from './research.js';

const $ = (id) => document.getElementById(id);
const bridge = window.IR;
const settings = Object.fromEntries(Object.entries(profiles).map(([id, profile]) => [
  id, {
    temp: 24, mode: 'Cool', fan: 'Auto', swing: Object.keys(profile.swings)[0],
    onTimer: null, offTimer: null,
  },
]));
const carrierOverrides = new Map();
const currentId = () => $('profile').value;

function transmit(id, state, action, label, hz = carrierOverrides.get(id) ?? carrierHz) {
  const profile = profiles[id];
  try {
    const { raw, pattern } = makeFrame(profile, state, action);
    const hex = Array.from(raw, (byte) => byte.toString(16).padStart(2, '0')).join(' ');
    const duration = pattern.reduce((sum, pulse) => sum + pulse, 0);
    $('frame').textContent = [
      profile.label + ' / ' + label,
      hz + ' Hz · ' + pattern.length + ' durations · ' + (duration / 1000).toFixed(1) + ' ms',
      'Header ' + pattern[0] + ' / ' + pattern[1] + ' µs',
      hex,
    ].join('\n');
    const error = bridge ? bridge.send(hz, JSON.stringify(pattern)) : 'Android IR bridge unavailable';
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

function testState(profile, action) {
  return {
    temp: 24, mode: 'Cool', fan: 'Auto', swing: Object.keys(profile.swings)[0],
    ...profile.testSettings?.[action],
  };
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
    stopResearch();
    stopSweep();
    transmit(id, testState(profile, action), action, label);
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
  $('activeCarrier').textContent = 'Carrier: ' + (carrierOverrides.get(currentId()) ?? carrierHz) + ' Hz';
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
  stopResearch();
  stopSweep();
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

for (const [id, profile] of Object.entries(profiles)) {
  $('sweepProfile').add(new Option(profile.label, id));
}
$('sweepProfile').value = 'magicool2193';
const ranges = JSON.parse(bridge?.carrierRanges?.() ?? 'null');
const candidates = ranges === null ? [] : sweepCarriers(ranges);
for (const hz of candidates) $('sweepCarrier').add(new Option(hz + ' Hz', String(hz)));
if (candidates.includes(carrierHz)) $('sweepCarrier').value = String(carrierHz);
let sweepTimer = null;
let sweeping = false;

function setSweepControls() {
  for (const id of ['startSweep', 'startFullSweep', 'retryCarrier', 'useCarrier', 'sweepCarrier']) {
    $(id).disabled = sweeping || !candidates.length;
  }
  $('sweepProfile').disabled = sweeping;
  $('stopSweep').disabled = !sweeping;
}

function stopSweep(message) {
  clearTimeout(sweepTimer);
  sweepTimer = null;
  if (sweeping) bridge?.setSweepActive?.(false);
  sweeping = false;
  setSweepControls();
  if (message) $('status').textContent = message;
}

function testPower(id, hz, label) {
  const profile = profiles[id];
  const action = profile.timer ? 'Power' : 'On';
  return transmit(id, testState(profile, action), action, label, hz);
}

function startSweep(profileIds) {
  stopResearch();
  const trials = profileIds.flatMap((id) => candidates.map((hz) => ({ id, hz })));
  if (sweeping || !trials.length) return;
  let next = 0;
  sweeping = true;
  setSweepControls();
  bridge?.setSweepActive?.(true);

  function sendNext() {
    if (next === trials.length) {
      stopSweep('Sweep complete. Choose a profile and frequency to retry.');
      return;
    }
    const { id, hz } = trials[next++];
    $('sweepProfile').value = id;
    $('sweepCarrier').value = String(hz);
    if (!testPower(id, hz, 'Carrier sweep')) {
      stopSweep();
      return;
    }
    $('status').textContent = profiles[id].label + ' · ' + hz + ' Hz (' + next + '/' + trials.length
      + '). Tap Stop if the AC responds.';
    sweepTimer = setTimeout(sendNext, 2000);
  }

  sendNext();
}

$('startSweep').onclick = () => startSweep([$('sweepProfile').value]);
$('startFullSweep').onclick = () => startSweep(Object.keys(profiles));
$('stopSweep').onclick = () => {
  const label = profiles[$('sweepProfile').value].label;
  stopSweep('Stopped after ' + label + ' at ' + $('sweepCarrier').value + ' Hz. Retry it to confirm.');
};
$('retryCarrier').onclick = () => {
  stopResearch();
  testPower($('sweepProfile').value, Number($('sweepCarrier').value), 'Carrier retry');
};
$('useCarrier').onclick = () => {
  const id = $('sweepProfile').value;
  const hz = Number($('sweepCarrier').value);
  carrierOverrides.set(id, hz);
  $('profile').value = id;
  render(true);
  $('status').textContent = 'Remote controls set to ' + hz + ' Hz for this session.';
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden && sweeping) stopSweep('Sweep stopped when the app moved to the background.');
});
setSweepControls();

$('hardware').textContent = bridge ? bridge.diagnostics() : 'Android IR bridge unavailable';
render();

$('status').textContent = candidates.length
  ? 'Ready. Point the phone at the AC and try one test at a time.'
  : 'Carrier sweep unavailable. Check Android IR support and the reported carrier ranges.';

const researchCandidates = candidatesForResearch();
let researchTimer = null;
let researchActive = false;
researchCandidates.forEach((c,i)=>$('researchProfile').add(new Option(c.label,String(i))));
function stopResearch(message) {
  clearTimeout(researchTimer);
  researchTimer=null;
  if(researchActive) {
    researchActive=false;
    bridge?.setSweepActive?.(false);
    $('researchStop').disabled=true;
    $('researchScan').disabled=false;
    $('researchSend').disabled=false;
    $('researchRawSend').disabled=false;
  }
  if(message) $('researchResult').textContent=message;
}
function researchSend(pattern,label) {
  try {
    const hz=Number($('researchHz').value);
    if(!Number.isInteger(hz)||hz<30000||hz>60000) throw Error('Choose a carrier from 30 to 60 kHz');
    const shaped=shapePattern(pattern,Number($('researchRepeat').value),Number($('researchGap').value),Number($('researchScale').value));
    const error=bridge?bridge.send(hz,JSON.stringify(shaped)):'Android IR bridge unavailable';
    $('frame').textContent=[label,hz+' Hz · '+shaped.length+' durations',shaped.join(', ')].join('\n');
    $('researchResult').textContent=error||label+' sent at '+hz+' Hz. Check AC response.';
    return !error;
  } catch(e) { $('researchResult').textContent=String(e); return false; }
}
$('researchSend').onclick=()=>{
  stopSweep();
  const c=researchCandidates[Number($('researchProfile').value)];
  researchSend(c.pattern,c.label);
};
$('researchRawSend').onclick=()=>{
  stopSweep();
  try {researchSend(rawPattern($('researchRaw').value),'Imported raw waveform');}
  catch(e){$('researchResult').textContent=String(e);}
};
$('researchScan').onclick=()=>{
  if(researchActive)return;
  stopSweep();
  researchActive=true;
  bridge?.setSweepActive?.(true);
  $('researchStop').disabled=false;
  $('researchScan').disabled=true;
  $('researchSend').disabled=true;
  $('researchRawSend').disabled=true;
  let i=0;
  function next(){
    if(i>=researchCandidates.length){stopResearch('Research scan complete.');return;}
    const c=researchCandidates[i];
    $('researchProfile').value=String(i++);
    if(!researchSend(c.pattern,c.label)){stopResearch();return;}
    researchTimer=setTimeout(next,5000);
  }
  next();
};
$('researchStop').onclick=()=>stopResearch('Stopped. Retry the selected candidate to confirm.');
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopResearch('Research scan stopped in background.');});
