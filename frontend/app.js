/* ============================================================
   Phanovex — Production App JS
   Cluster dashboard · Fleet console · Chart engine
   ============================================================ */
"use strict";

const DEMO = {
  risk: 99,
  cluster: 4,
  vision: 2.46,
  weight: 5.936,
  pressure: 2.923,
  moisture: 6.41,

  fleet: [68.0, 69.4, 70.2, 71.1, 72.8, 74.2, 76.1, 77.0, 78.4, 80.1, 82.6, 84.0],
  fleetMonths: ['Jun','Jul','Aug','Sep','Oct','Nov','Dec','Jan','Feb','Mar','Apr','May'],

  clusterCenters: [
    { x:0.17, y:0.16, label:'Low risk',  color:'#22c55e', glow:'rgba(34,197,94,0.25)' },
    { x:0.40, y:0.38, label:'Watch',     color:'#f59e0b', glow:'rgba(245,158,11,0.25)' },
    { x:0.65, y:0.63, label:'At risk',   color:'#f97316', glow:'rgba(249,115,22,0.25)' },
    { x:0.86, y:0.85, label:'Critical',  color:'#ef4444', glow:'rgba(239,68,68,0.25)' },
  ],

  signals: [
    { name:'Vision Carry-Back', val:'2.46%',  pct:82, color:'#3b82f6', status:'crit' },
    { name:'Weight Delta',      val:'5.9 t',  pct:71, color:'#a855f7', status:'warn' },
    { name:'Hyd. Pressure',     val:'2.92 MPa',pct:68, color:'#f59e0b', status:'warn' },
    { name:'Moisture Index',    val:'6.41%',  pct:54, color:'#22c55e', status:'ok'   },
    { name:'Tilt Angle',        val:'43.2°',  pct:40, color:'#60a5fa', status:'ok'   },
  ],

  interventions: [
    { sev:'crit', time:'13:42', msg:'Truck 07 — Cluster 4 risk. Dump-angle correction sent (+4°)',  truck:'T07' },
    { sev:'warn', time:'13:38', msg:'Truck 23 — Cluster 3 detected. Driver alerted.',               truck:'T23' },
    { sev:'ok',   time:'13:31', msg:'Truck 11 — Cluster 1 resolved after angle correction.',        truck:'T11' },
    { sev:'crit', time:'13:20', msg:'Truck 07 — Moisture spike 8.1%. Pre-dump intervention.',       truck:'T07' },
    { sev:'warn', time:'13:14', msg:'Truck 42 — Hydraulic anomaly. Pressure 3.2 MPa logged.',       truck:'T42' },
    { sev:'ok',   time:'13:08', msg:'Truck 18 — Low risk haul cycle completed. No intervention.',   truck:'T18' },
    { sev:'crit', time:'12:59', msg:'Truck 03 — Critical carry-back 3.1%. Manual check flagged.',   truck:'T03' },
    { sev:'warn', time:'12:46', msg:'Truck 55 — Watch cluster. Monitoring next 2 cycles.',          truck:'T55' },
  ],

  timeline: [82,74,68,91,95,78,63,54,72,88,99,75,61,58,80,93,77,65,84,97,88,72,55,99],
};

// ── helpers ──────────────────────────────────────────────────
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function rand(lo, hi)      { return lo + Math.random()*(hi-lo); }

/* Seeded pseudo-random — mulberry32 */
function mulberry32(seed) {
  return function() {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

function setupCanvas(canvas) {
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth || canvas.offsetWidth || parseInt(canvas.width);
  const h = canvas.clientHeight || canvas.offsetHeight || parseInt(canvas.height);
  canvas.width  = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, W: w, H: h };
}

// ── Nav active state ──────────────────────────────────────────
function renderNav() {
  const active = document.body.dataset.page;
  document.querySelectorAll('[data-nav]').forEach(el => {
    el.classList.toggle('active', el.dataset.nav === active);
  });
}

// ──────────────────────────────────────────────────────────────
// CLUSTER PAGE
// ──────────────────────────────────────────────────────────────

function buildSignalRows() {
  const el = document.getElementById('signal-rows');
  if (!el) return;
  el.innerHTML = DEMO.signals.map(s => `
    <div class="signal-row">
      <span class="signal-dot" style="background:${s.color};box-shadow:0 0 6px ${s.color}88;"></span>
      <span class="signal-name">${s.name}</span>
      <div class="signal-bar-wrap">
        <div class="signal-bar" style="width:${s.pct}%;background:${s.color};opacity:.75;"></div>
      </div>
      <span class="signal-val">${s.val}</span>
      <span class="signal-status ${s.status}">${s.status === 'crit' ? 'Critical' : s.status === 'warn' ? 'Elevated' : 'Normal'}</span>
    </div>`).join('');
}

function buildLogRows() {
  const el = document.getElementById('log-rows');
  if (!el) return;
  el.innerHTML = DEMO.interventions.map(i => `
    <div class="log-row">
      <span class="log-sev ${i.sev}"></span>
      <span class="log-time">${i.time}</span>
      <span class="log-msg">${i.msg}</span>
      <span class="log-truck">${i.truck}</span>
    </div>`).join('');
}

function drawRiskArc() {
  const canvas = document.getElementById('risk-arc-canvas');
  if (!canvas) return;
  const { ctx, W, H } = setupCanvas(canvas);
  const cx = W/2, cy = H/2, r = Math.min(W,H)*0.4;
  const risk = DEMO.risk;
  const startAngle = Math.PI * 0.75;
  const endAngle   = Math.PI * 2.25;
  const fillAngle  = startAngle + (endAngle - startAngle) * (risk/100);

  // Background arc
  ctx.beginPath();
  ctx.arc(cx, cy, r, startAngle, endAngle);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Coloured fill arc
  const grad = ctx.createLinearGradient(cx-r, cy, cx+r, cy);
  grad.addColorStop(0,   '#22c55e');
  grad.addColorStop(0.45,'#f59e0b');
  grad.addColorStop(0.75,'#ef4444');
  grad.addColorStop(1,   '#b91c1c');
  ctx.beginPath();
  ctx.arc(cx, cy, r, startAngle, fillAngle);
  ctx.strokeStyle = grad;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.shadowColor = '#ef4444';
  ctx.shadowBlur = 14;
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawClusterScatter() {
  const canvas = document.getElementById('cluster-canvas');
  if (!canvas) return;
  const { ctx, W, H } = setupCanvas(canvas);
  const pad = { t:40, r:40, b:50, l:60 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;

  // Background
  ctx.fillStyle = '#0c1829';
  ctx.fillRect(0,0,W,H);

  // Grid
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for(let i=0;i<=5;i++){
    const x = pad.l + pw*(i/5);
    const y = pad.t + ph*(i/5);
    ctx.beginPath(); ctx.moveTo(x,pad.t); ctx.lineTo(x,pad.t+ph); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(pad.l,y); ctx.lineTo(pad.l+pw,y); ctx.stroke();
  }

  // Axes labels
  ctx.fillStyle = 'rgba(148,163,184,0.7)';
  ctx.font = '600 11px Inter,sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Vision carry-back risk →', pad.l + pw/2, H - 8);
  ctx.save();
  ctx.translate(14, pad.t + ph/2);
  ctx.rotate(-Math.PI/2);
  ctx.fillText('Pressure + moisture signal →', 0, 0);
  ctx.restore();

  // Axis ticks
  ctx.fillStyle = 'rgba(100,116,139,0.8)';
  ctx.font = '500 10px JetBrains Mono,monospace';
  const xlabels = ['Low','','Med','','High'];
  const ylabels = ['Low','','Med','','High'];
  xlabels.forEach((l,i) => {
    ctx.textAlign = 'center';
    ctx.fillText(l, pad.l + pw*(i/4), pad.t+ph+16);
  });
  ylabels.forEach((l,i) => {
    ctx.textAlign = 'right';
    ctx.fillText(l, pad.l-8, pad.t + ph*(1-i/4) + 4);
  });

  // Cluster halos
  DEMO.clusterCenters.forEach(c => {
    const cx2 = pad.l + c.x * pw;
    const cy2 = pad.t + (1-c.y)*ph;
    const g = ctx.createRadialGradient(cx2,cy2,0,cx2,cy2,70);
    g.addColorStop(0, c.glow);
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx2,cy2,70,0,Math.PI*2); ctx.fill();
  });

  // Scatter points — seeded by cluster
  const rng = mulberry32(42);
  DEMO.clusterCenters.forEach((c,ci) => {
    const count = [14,12,10,12][ci];
    const spread = [0.055,0.048,0.045,0.042][ci];
    for(let i=0;i<count;i++){
      const px = clamp(c.x + (rng()-0.5)*spread*2, 0.05, 0.95);
      const py = clamp(c.y + (rng()-0.5)*spread*2, 0.05, 0.95);
      const sx = pad.l + px*pw;
      const sy = pad.t + (1-py)*ph;
      // Outer glow
      ctx.beginPath();
      ctx.arc(sx, sy, 9, 0, Math.PI*2);
      ctx.fillStyle = c.color + '22';
      ctx.fill();
      // Point
      ctx.beginPath();
      ctx.arc(sx, sy, 5.5, 0, Math.PI*2);
      ctx.fillStyle = c.color;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(sx, sy, 2, 0, Math.PI*2);
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fill();
    }
    // Cluster label
    const lx = pad.l + c.x*pw + 12;
    const ly = pad.t + (1-c.y)*ph - 12;
    ctx.fillStyle = c.color;
    ctx.font = '700 11.5px Inter,sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(c.label, lx, ly);
  });

  // Current haul — pulsing ring
  const hx = pad.l + 0.90*pw;
  const hy = pad.t + (1-0.88)*ph;

  ctx.save();
  ctx.beginPath();
  ctx.arc(hx, hy, 16, 0, Math.PI*2);
  ctx.strokeStyle = 'rgba(96,165,250,0.35)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(hx, hy, 8, 0, Math.PI*2);
  ctx.fillStyle = '#60a5fa';
  ctx.shadowColor = '#3b82f6';
  ctx.shadowBlur = 18;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(hx, hy, 3, 0, Math.PI*2);
  ctx.fillStyle = '#fff';
  ctx.fill();

  ctx.fillStyle = '#93c5fd';
  ctx.font = '700 12px Inter,sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Current haul  99/100', hx + 14, hy - 6);
  ctx.fillStyle = 'rgba(147,197,253,0.65)';
  ctx.font = '500 10.5px Inter,sans-serif';
  ctx.fillText('Truck 07 · Cluster 4', hx + 14, hy + 8);
}

function drawTimeline() {
  const canvas = document.getElementById('timeline-canvas');
  if (!canvas) return;
  const { ctx, W, H } = setupCanvas(canvas);
  const pad = { t:18, r:24, b:32, l:40 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;
  const vals = DEMO.timeline;
  const n = vals.length;

  ctx.fillStyle = '#fff';
  ctx.fillRect(0,0,W,H);

  // Horizontal band backgrounds
  const bands = [
    { lo:0,  hi:40, color:'rgba(34,197,94,0.05)' },
    { lo:40, hi:70, color:'rgba(245,158,11,0.06)' },
    { lo:70, hi:100,color:'rgba(239,68,68,0.06)' },
  ];
  bands.forEach(b => {
    const y1 = pad.t + ph*(1 - b.hi/100);
    const y2 = pad.t + ph*(1 - b.lo/100);
    ctx.fillStyle = b.color;
    ctx.fillRect(pad.l, y1, pw, y2-y1);
  });

  // Grid
  ctx.strokeStyle = 'rgba(20,38,66,0.06)';
  ctx.lineWidth = 1;
  [0,25,50,75,100].forEach(v => {
    const y = pad.t + ph*(1-v/100);
    ctx.beginPath(); ctx.moveTo(pad.l,y); ctx.lineTo(pad.l+pw,y); ctx.stroke();
    ctx.fillStyle = '#8494a7';
    ctx.font = '500 10px JetBrains Mono,monospace';
    ctx.textAlign = 'right';
    ctx.fillText(v, pad.l-6, y+4);
  });

  // Threshold line at 70
  ctx.setLineDash([5,4]);
  ctx.strokeStyle = 'rgba(239,68,68,0.4)';
  ctx.lineWidth = 1;
  const ty = pad.t + ph*(1-70/100);
  ctx.beginPath(); ctx.moveTo(pad.l,ty); ctx.lineTo(pad.l+pw,ty); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(239,68,68,0.7)';
  ctx.font = '600 10px Inter,sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Alert threshold (70)', pad.l+4, ty-4);

  // Fill area under line
  ctx.beginPath();
  vals.forEach((v,i) => {
    const x = pad.l + (i/(n-1))*pw;
    const y = pad.t + ph*(1-v/100);
    i===0 ? ctx.moveTo(x,y) : ctx.lineTo(x,y);
  });
  ctx.lineTo(pad.l+pw, pad.t+ph);
  ctx.lineTo(pad.l, pad.t+ph);
  ctx.closePath();
  const fillG = ctx.createLinearGradient(0,pad.t,0,pad.t+ph);
  fillG.addColorStop(0,'rgba(47,111,214,0.15)');
  fillG.addColorStop(1,'rgba(47,111,214,0)');
  ctx.fillStyle = fillG;
  ctx.fill();

  // Line
  ctx.beginPath();
  vals.forEach((v,i) => {
    const x = pad.l + (i/(n-1))*pw;
    const y = pad.t + ph*(1-v/100);
    i===0 ? ctx.moveTo(x,y) : ctx.lineTo(x,y);
  });
  ctx.strokeStyle = '#2f6fd6';
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Dots — colour by severity
  vals.forEach((v,i) => {
    const x = pad.l + (i/(n-1))*pw;
    const y = pad.t + ph*(1-v/100);
    const col = v>=70 ? '#ef4444' : v>=40 ? '#f59e0b' : '#22c55e';
    ctx.beginPath(); ctx.arc(x,y,4,0,Math.PI*2);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.beginPath(); ctx.arc(x,y,1.8,0,Math.PI*2);
    ctx.fillStyle = '#fff';
    ctx.fill();
  });

  // X labels
  ctx.fillStyle = '#8494a7';
  ctx.font = '500 10px Inter,sans-serif';
  ctx.textAlign = 'center';
  vals.forEach((_,i) => {
    if(i%3===0) {
      const x = pad.l + (i/(n-1))*pw;
      ctx.fillText('H'+(i+1), x, H-6);
    }
  });
}

// ──────────────────────────────────────────────────────────────
// FLEET PAGE
// ──────────────────────────────────────────────────────────────

function buildTruckGrid() {
  const el = document.getElementById('truck-grid');
  if (!el) return;
  const rng = mulberry32(7);

  const truckData = Array.from({length:100}, (_,i) => {
    const n = i + 1;
    const r = rng();
    let status, label;
    if      (i < 3)  { status = 'st-maint'; label = 'Maintenance'; }
    else if (r < 0.06){ status = 'st-ota';   label = 'OTA updating'; }
    else if (r < 0.16){ status = 'st-crit';  label = 'Critical risk'; }
    else if (r < 0.35){ status = 'st-watch'; label = 'Watch'; }
    else if (r < 0.42){ status = 'st-idle';  label = 'Idle'; }
    else              { status = 'st-ok';    label = 'Low-risk'; }

    const score = status==='st-crit' ? Math.round(rand(70,99)) :
                  status==='st-watch'? Math.round(rand(40,69)) :
                  status==='st-ok'   ? Math.round(rand(5,39))  : null;

    const tooltip = `T${String(n).padStart(2,'0')} · ${label}${score!==null?' · '+score+'/100':''}`;
    return { n, status, tooltip };
  });

  el.innerHTML = truckData.map(t => `
    <div class="truck-cell ${t.status}" title="${t.tooltip}">
      <div class="truck-tooltip">${t.tooltip}</div>
    </div>`).join('');
}

function drawFleetAccuracy() {
  const canvas = document.getElementById('fleet-accuracy-canvas');
  if (!canvas) return;
  const { ctx, W, H } = setupCanvas(canvas);
  const pad = { t:28, r:80, b:44, l:50 };
  const pw = W - pad.l - pad.r;
  const ph = H - pad.t - pad.b;
  const vals = DEMO.fleet;
  const months = DEMO.fleetMonths;
  const n = vals.length;
  const MIN = 64, MAX = 100;

  ctx.fillStyle = '#fff';
  ctx.fillRect(0,0,W,H);

  // Confidence band
  const bandTop    = vals.map(v => Math.min(v+3, MAX));
  const bandBottom = vals.map(v => Math.max(v-2, MIN));
  ctx.beginPath();
  bandTop.forEach((v,i) => {
    const x = pad.l + (i/(n-1))*pw;
    const y = pad.t + ph*(1-(v-MIN)/(MAX-MIN));
    i===0 ? ctx.moveTo(x,y) : ctx.lineTo(x,y);
  });
  [...bandBottom].reverse().forEach((v,i) => {
    const ri = n-1-i;
    const x = pad.l + (ri/(n-1))*pw;
    const y = pad.t + ph*(1-(v-MIN)/(MAX-MIN));
    ctx.lineTo(x,y);
  });
  ctx.closePath();
  ctx.fillStyle = 'rgba(47,111,214,0.08)';
  ctx.fill();

  // Grid
  ctx.strokeStyle = 'rgba(20,38,66,0.06)';
  ctx.lineWidth = 1;
  [65,70,75,80,85,90,95,100].forEach(v => {
    const y = pad.t + ph*(1-(v-MIN)/(MAX-MIN));
    ctx.beginPath(); ctx.moveTo(pad.l,y); ctx.lineTo(pad.l+pw,y); ctx.stroke();
    ctx.fillStyle = '#8494a7';
    ctx.font = '500 10px JetBrains Mono,monospace';
    ctx.textAlign = 'right';
    ctx.fillText(v+'%', pad.l-6, y+4);
  });

  // 90% target
  ctx.setLineDash([5,4]);
  ctx.strokeStyle = 'rgba(34,197,94,0.45)';
  ctx.lineWidth = 1.5;
  const t90y = pad.t + ph*(1-(90-MIN)/(MAX-MIN));
  ctx.beginPath(); ctx.moveTo(pad.l,t90y); ctx.lineTo(pad.l+pw,t90y); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(34,197,94,0.8)';
  ctx.font = '600 10.5px Inter,sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('90% target', pad.l+pw+72, t90y+4);

  // Filled area
  ctx.beginPath();
  vals.forEach((v,i) => {
    const x = pad.l + (i/(n-1))*pw;
    const y = pad.t + ph*(1-(v-MIN)/(MAX-MIN));
    i===0 ? ctx.moveTo(x,y) : ctx.lineTo(x,y);
  });
  ctx.lineTo(pad.l+pw, pad.t+ph);
  ctx.lineTo(pad.l, pad.t+ph);
  ctx.closePath();
  const g = ctx.createLinearGradient(0,pad.t,0,pad.t+ph);
  g.addColorStop(0,'rgba(47,111,214,0.22)');
  g.addColorStop(1,'rgba(47,111,214,0)');
  ctx.fillStyle = g; ctx.fill();

  // Main line
  ctx.beginPath();
  vals.forEach((v,i) => {
    const x = pad.l + (i/(n-1))*pw;
    const y = pad.t + ph*(1-(v-MIN)/(MAX-MIN));
    i===0 ? ctx.moveTo(x,y) : ctx.lineTo(x,y);
  });
  ctx.strokeStyle = '#2f6fd6';
  ctx.lineWidth = 2.5;
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(47,111,214,0.3)';
  ctx.shadowBlur = 10;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Dots
  vals.forEach((v,i) => {
    const x = pad.l + (i/(n-1))*pw;
    const y = pad.t + ph*(1-(v-MIN)/(MAX-MIN));
    ctx.beginPath(); ctx.arc(x,y,4.5,0,Math.PI*2);
    ctx.fillStyle = '#2f6fd6'; ctx.fill();
    ctx.beginPath(); ctx.arc(x,y,2,0,Math.PI*2);
    ctx.fillStyle = '#fff'; ctx.fill();
  });

  // Inline value labels at last point
  const lv = vals[n-1];
  const lx = pad.l + pw;
  const ly = pad.t + ph*(1-(lv-MIN)/(MAX-MIN));
  ctx.fillStyle = '#142642';
  ctx.font = '700 13px Inter,sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(lv.toFixed(1)+'%', lx+8, ly+4);

  // Month labels
  ctx.fillStyle = '#8494a7';
  ctx.font = '500 10.5px Inter,sans-serif';
  ctx.textAlign = 'center';
  months.forEach((m,i) => {
    const x = pad.l + (i/(n-1))*pw;
    ctx.fillText(m, x, H-10);
  });
}

// ──────────────────────────────────────────────────────────────
// Shared home page charts (legacy compatibility)
// ──────────────────────────────────────────────────────────────
function drawClusterPlot(canvas) { drawClusterScatter(); }
function drawFleetChart(canvas) { drawFleetAccuracy(); }

// ──────────────────────────────────────────────────────────────
// Bootstrap
// ──────────────────────────────────────────────────────────────
function wirePage() {
  renderNav();
  const page = document.body.dataset.page;

  if (page === 'cluster') {
    buildSignalRows();
    buildLogRows();
    drawRiskArc();
    drawClusterScatter();
    drawTimeline();
    window.addEventListener('resize', () => {
      drawClusterScatter();
      drawTimeline();
    });
  }

  if (page === 'fleet') {
    buildTruckGrid();
    drawFleetAccuracy();
    window.addEventListener('resize', () => drawFleetAccuracy());
  }

  // Home page legacy canvases
  const cc = document.querySelector('[data-chart="cluster"]');
  if (cc) {
    drawClusterPlot(cc);
    window.addEventListener('resize', () => drawClusterPlot(cc));
  }
  const fc = document.querySelector('[data-chart="fleet"]');
  if (fc) {
    drawFleetChart(fc);
    window.addEventListener('resize', () => drawFleetChart(fc));
  }
}

document.addEventListener('DOMContentLoaded', wirePage);
