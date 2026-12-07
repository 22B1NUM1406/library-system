// Найдвартай байдал (Reliability) ба хүртээмж (Availability)-ийн туршилт.
//   1) Supervisor: серверийг асааж, унавал RESTART_DELAY_MS хүлээгээд дахин асаана (PM2/Railway restart policy-тэй адил)
//   2) Ачаалал: секундэд ~20 хайлтын хүсэлт тасралтгүй илгээнэ
//   3) Monitor: 250 мс тутам /api/health шалгаж, up/down төлөвийг бүртгэнэ
//   4) MTBF = нийт ажилласан хугацаа / гэмтлийн тоо,  MTTR = нийт зогссон хугацаа / гэмтлийн тоо,
//      Availability = MTBF / (MTBF + MTTR)
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const DURATION_S = Number(process.env.DURATION_S || 300);
const PORT = 4100;
const RESTART_DELAY_MS = 1000;
const CRASH_RATE = process.env.CHAOS_CRASH_RATE || '0.001';
const base = `http://127.0.0.1:${PORT}`;

let child = null;
let stopping = false;
const events = [];
const t0 = Date.now();
const rel = () => (Date.now() - t0) / 1000;

function start() {
  child = spawn(process.execPath, ['perf/chaos-server.js'], {
    env: { ...process.env, PORT: String(PORT), CHAOS_CRASH_RATE: CRASH_RATE }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.on('exit', () => {
    events.push({ t: rel(), type: 'crash' });
    if (!stopping) setTimeout(start, RESTART_DELAY_MS);
  });
}

// Monitor: up/down шилжилтийг бүртгэнэ
const samples = [];
let lastUp = null;
const transitions = [];
async function probe() {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 500);
  let up = false;
  try {
    const r = await fetch(`${base}/api/health`, { signal: ctrl.signal });
    up = r.ok;
  } catch { up = false; }
  clearTimeout(timer);
  const t = rel();
  samples.push({ t, up });
  if (lastUp !== null && up !== lastUp) transitions.push({ t, to: up ? 'UP' : 'DOWN' });
  lastUp = up;
}

let sent = 0;
let failed = 0;
async function traffic() {
  sent += 1;
  try {
    const r = await fetch(`${base}/api/books?q=code`);
    if (!r.ok) failed += 1;
  } catch { failed += 1; }
}

start();
await new Promise((r) => setTimeout(r, 1500)); // анхны асалт
const probeTimer = setInterval(probe, 250);
const trafficTimer = setInterval(traffic, 50);
await new Promise((r) => setTimeout(r, DURATION_S * 1000));
clearInterval(probeTimer);
clearInterval(trafficTimer);
stopping = true;
child.kill();

// Тооцоолол: monitor-ын дээжээр up/down хугацааг нэгтгэнэ
let upTime = 0;
let downTime = 0;
for (let i = 1; i < samples.length; i += 1) {
  const dt = samples[i].t - samples[i - 1].t;
  if (samples[i - 1].up) upTime += dt; else downTime += dt;
}
const failures = transitions.filter((x) => x.to === 'DOWN').length;
const outages = [];
let downAt = null;
for (const x of transitions) {
  if (x.to === 'DOWN') downAt = x.t;
  else if (downAt !== null) { outages.push(+(x.t - downAt).toFixed(2)); downAt = null; }
}
const MTBF = failures ? upTime / failures : upTime;
const MTTR = failures ? downTime / failures : 0;
const result = {
  durationS: +(upTime + downTime).toFixed(1),
  crashRatePerRequest: Number(CRASH_RATE),
  restartDelayMs: RESTART_DELAY_MS,
  probes: samples.length,
  failures,
  outagesS: outages,
  upTimeS: +upTime.toFixed(1),
  downTimeS: +downTime.toFixed(1),
  MTBF_s: +MTBF.toFixed(1),
  MTTR_s: +MTTR.toFixed(2),
  availabilityPct: +((MTBF / (MTBF + MTTR)) * 100).toFixed(3),
  measuredUptimePct: +((upTime / (upTime + downTime)) * 100).toFixed(3),
  trafficRequests: sent,
  trafficFailed: failed,
  requestSuccessPct: +(((sent - failed) / sent) * 100).toFixed(3),
};
writeFileSync('evidence/reliability-results.json', JSON.stringify({ result, transitions }, null, 2));
console.log(JSON.stringify(result, null, 2));
process.exit(0);
