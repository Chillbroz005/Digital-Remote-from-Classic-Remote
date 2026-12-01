// Independent candidate encoder based on the publicly documented wire format:
// https://github.com/crankyoldgit/IRremoteESP8266/issues/2204
// MSB-first bytes; the existing WLP representation is inverted and bit-reversed.
const reverse = b => { let r=0; for(let i=0;i<8;i++) r=(r<<1)|((b>>i)&1); return r; };
export function issue2204(mode=2, display=true, temp=24, swing=0, fan=0) {
  if(!Number.isInteger(mode)||mode<0||mode>6||!Number.isInteger(temp)||temp<16||temp>30||
     !Number.isInteger(swing)||swing<0||swing>6||!Number.isInteger(fan)||fan<0||fan>3) throw Error('Invalid candidate state');
  const data=[0xea,0x32,0x0a,0,0,[4,0x24,0x25,0x64,0xa4,0x65,0x26][mode],display?0xc0:0xc4,
    reverse(31-temp),[0x1c,0x10,8,0x18,4,0x14,0][swing]+(mode===6?2:[0,0x40,0xc0,0xa0][fan]),0,0,0,0];
  const sum=data.reduce((s,b)=>s+reverse(b^255),12)&255;
  data.push(reverse(sum)^255);
  const pattern=[3370,1365];
  for(const b of data) for(let bit=7;bit>=0;bit--) pattern.push(580,b&(1<<bit)?1003:250);
  pattern.push(600);
  return {data,pattern};
}
// SmartIR MIT-licensed sample packets, not confirmed for Magicool IDU 42294.
// Broadlink stores pulse durations, not the measured carrier. 38 kHz is a trial value.
export const smartIR = [
  {
    "id": 1540,
    "model": "SPIS412L",
    "on": "JgBgAQABLZUUNhY2FRAWEBURFREVERU3FBEVNhY1FhAVERURFRIVERQRFREUERYQFREWEBYRFBEVERY1FhAUEhQSFDcVNxQSFBEVERQSFBEVERURFhEUEhQRFREUERURFREVERUSFBEWAAEHFDcUERURFREUEhYQFhAXNRQ3FBEVERYQFBIVERQSFREVERQRFREWEBURFBIUEhURFBIUERURFREUEhQSFBIUEhYPFREVERQSFBIUEhQSFhAUERYQFhAUEhQSFREUEhURFBEVERURFREUEhQSFBIVERQRFTcUERURFREVNxQ3FTYVAAEIFREVERUQFhAVERURFRITExQRFTYVERQSFBIVERURFREWEBQRFREUEhURFREVERURFREWDxURFREVERURFRIUERURFhAUEhQRFREVEhQSFBIVEBURExMUEhQSFBIUEhURFREUNxQRFREVERUSFBIVEBQADQUAAAAAAAAAAA==",
    "off": "JgBgAQABLJYVNhU2FREUEhQSFBIVERU3FBEVNhU2FBIUEhUSFBIUEhQ3FDcUNxQTExIUEhQSFREUEhMSFDcVERU3FTYUOBQSFBIUERQTExITExMTFBIVERQSFBMTERURFREVEhQTExEUAAEJFREUEhQSFBEVEhQSFBIUNxQ3FhAUEhQSFBMUERMTFBIUERUSFBETExQTExIUEhURFBIUERURFBIUExMSFBIWEBYQFBMSExQRFREVERUSFBIUERQSFBITEhYRFBITExQSFBEVERURFBIUExMSFBIUEhQSFDcUERURFDgVNhQ4FDcUAAEJFBEVERQSFBIUEhQTExIUExM3FBEVERURFBIUEhUSExMTEhQTExIUERQSFBIVEhQSFBEUEhQSFBEVERUSFBIUEhQRFREUExMSFBIVERQSFBMTERQTExIUEhQSFBMTEhQSFDcUEhQSFBEVERUSFBIUEhMADQUAAAAAAAAAAA=="
  },
  {
    "id": 1541,
    "model": "ABM859/G",
    "on": "JgBoAAABGpMSNxI4ERMSFBITERQRFBI4ERQSNxE3EhMSFBEUEhISFREUERMSOBAVEhMSExEUEhQSEhI4ERMSFREUETcSNxITEhQRFBISEhURFBETEhMSFRAUEhMSFBEUERQSExITERQSAA0F",
    "off": "JgBoAAABHJISOBE4ERMSFBITEhMRFBI4ERQSNxE3EhQRFBITEhMRFRITEhISOBEUEhQRExITEhURExI3ERQSFBITERQRFBITEhQRFBISEhURFBISEhQRFRISEhMSFBEUEhMSFBETEhMSAA0F"
  },
  {
    "id": 1542,
    "model": "SPIS412L",
    "on": "JgCSAAABJpMWNRYRFhEWNRYRFhEWERYRFhEWERYRFjUWERYRFhEWERYRFhEWERYRFhEWERY1FhEWERYRFhEWERY1FhEWNRYRFhEWNRYRFgACkBYRFhEWERYRFhEWERYRFhEWERY1FhEWERYRFjUWERYRFhEWERYRFhEWERYRFhEWERYRFhEWERYRFjUWERY1FjUWAA0FAAAAAAAAAAAAAA==",
    "off": "JgCSAAABJpMVNhUTFRIVEhYSFhEWEhUTFRMVNhU2FjYVEhYSFRIWEhYSFRIWEhUSFhIVEhYSFTYWEhUSFhIVExU2FhIVNhYSFRIWNhUTFQACjxUSFjcVNhYSFRMVEhYSFRMZMhUSFhIVEhYSFTcVEhUTFRIVExUSFhIVEhYSFRMVEhUSFhIVEhYSFTcVNhYSFTYWAA0F"
  }
];
export function broadlinkPattern(encoded) {
  const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
  if(bytes[0]!==0x26 || bytes.length<6) throw Error('Not a Broadlink IR packet');
  const end=4+bytes[2]+256*bytes[3];
  if(end>bytes.length) throw Error('Truncated Broadlink packet');
  const pulses=[];
  for(let i=4;i<end;) {
    let ticks=bytes[i++];
    if(ticks===0) {
      if(i+1>=end) throw Error('Truncated long duration');
      ticks=256*bytes[i++]+bytes[i++];
      // Broadlink end marker 0x000d05; padding is not an optical pulse.
      if(ticks===0x0d05) break;
    }
    if(!ticks) throw Error('Zero pulse');
    pulses.push(Math.round(ticks*8192/269));
  }
  if(!pulses.length) throw Error('Empty packet');
  // Retain encoded repetitions and internal gaps, discard final idle space.
  if(pulses.length%2===0) pulses.pop();
  return pulses;
}
export function shapePattern(pattern,repeats=1,gap=40000,scale=100) {
  if(![1,2,3].includes(repeats)||![20000,40000,80000].includes(gap)||![90,100,110].includes(scale)) throw Error('Invalid timing option');
  if(!Array.isArray(pattern)||!pattern.length||pattern.some(x=>!Number.isSafeInteger(x)||x<=0)) throw Error('Invalid raw pulse durations');
  let frame=pattern.map(x=>Math.max(1,Math.round(x*scale/100)));
  if(frame.length%2===0) frame.pop();
  const out=[];
  for(let i=0;i<repeats;i++){if(i)out.push(gap);out.push(...frame);}
  if(out.reduce((a,b)=>a+b,0)>=2000000) throw Error('Pattern reaches Android two-second limit');
  return out;
}
export function rawPattern(text) {
  const cleaned=text.trim().replace(/^\[/,'').replace(/\]$/,'').trim();
  if(!/^\d+(?:[\s,]+\d+)*$/.test(cleaned)) throw Error('Enter positive integer durations separated by commas or spaces');
  const values=cleaned.split(/[\s,]+/).map(Number);
  if(values.length>10000) throw Error('Too many durations');
  return shapePattern(values);
}
export function candidatesForResearch() {
  return [
    ...[2,3,4,5,1].flatMap(mode=>[true,false].map(display=>({
      label:'Issue #2204 · '+['Off','Auto','C1','C2','C3','C4','Turbo'][mode]+' · display '+(display?'A':'B'),
      pattern:issue2204(mode,display).pattern
    }))),
    ...smartIR.map(x=>({label:'SmartIR '+x.id+' · '+x.model+' · Cool 24°C',pattern:broadlinkPattern(x.on)})),
  ];
}
