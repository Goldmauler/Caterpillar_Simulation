/* ==========================================================
   Phanovex — DEM Simulation Engine v5
   COORDINATE MODEL (clear and correct):

   Every SimInstance has a "tray frame":
     • Origin = pivot point (left end of tray, top surface)
     • +X axis = along tray toward right (downhill when tilted)
     • +Y axis = perpendicular ABOVE tray surface (upward from liner)

   Particle state is stored in tray-frame coordinates:
     px  = position along tray  (0 … trayLen)
     py  = height above surface (≥ r)

   World (canvas) coordinates:
     wx = pivotX + px*cos(θ) - py*sin(θ)
     wy = pivotY + px*sin(θ) + py*cos(θ)
   where θ is measured from horizontal, positive = tilting down-right
   (canvas Y increases downward, so sin(θ) for the "along" direction
    points down-right, and the "above" direction points up-left = -sin,+cos)

   The tray top edge in world space sits exactly at py=0:
     wx = pivotX + px*cos(θ)
     wy = pivotY + px*sin(θ)
   Particles at py=r sit r pixels above that edge (toward upper-left
   when tilted), which is visually ON the tray. ✓

   Physics in tray frame:
     gravity along tray  = g·sin(θ)   → accelerates px (downhill)
     gravity into tray   = g·cos(θ)   → normal force, drives py toward r
   ========================================================== */
(function () {
  "use strict";

  /* ── Timeline ── */
  const T_SETTLE   = 1.8;
  const T_TILT_END = 7.2;
  const T_END      = 12.0;

  /* ── Physics ── */
  const GRAV       = 380;   // px / s²
  const VIB_FREQ   = 5;     // Hz
  const VIB_AMP    = 12;    // px/s impulse per vibration cycle

  /* ── Surface table ── */
  const SURFACES = [
    { id:'flat',    color:'#ef4444', retRate:0.28, relAngle:33, mu:0.15, cA:1.00 },
    { id:'grooved', color:'#3b82f6', retRate:0.07, relAngle:12, mu:0.10, cA:0.40 },
    { id:'wave',    color:'#22c55e', retRate:0.04, relAngle: 8, mu:0.08, cA:0.25 },
  ];

  /* ── Typed-array particle layout ── */
  const F = { PX:0, PVX:1, PY:2, PVY:3, R:4, ANG:5, ALPHA:6 };
  const FLEN = 7;
  /* Int8 flags per particle: [released, stuck, onTray, hueIdx, radIdx] */
  const FL = { REL:0, STK:1, ON:2, HUE:3, RID:4 };
  const FILEN = 5;

  /* ── Global state ── */
  let simTime=0, running=false, paused=false, speed=1, NUM_P=200;
  let sims=[], retHistory=[], animId=null, lastTs=0, frameCount=0;
  const $ = id => document.getElementById(id);

  /* ── Seeded PRNG ── */
  let _s = 0xDEAD1337;
  const srnd = () => {
    _s ^= _s<<13; _s ^= _s>>>17; _s ^= _s<<5;
    return ((_s>>>0)/4294967296);
  };
  const seedReset = () => { _s = 0xDEAD1337; };
  const rnd = (lo,hi) => lo + srnd()*(hi-lo);

  /* ── Tilt schedule ── */
  const tiltAt = t =>
    t < T_SETTLE ? 0 :
    t < T_TILT_END ? 45*(t-T_SETTLE)/(T_TILT_END-T_SETTLE) : 45;

  /* ── Sprite atlas (pre-baked ore circles) ── */
  const SRADII = [3,3.5,4,4.5,5,5.5,6,7];
  const SHUES  = [22,27,32,38];
  const SW=20, SH=20;
  let atlas = null;

  function buildAtlas() {
    const W = SW*SHUES.length, H = SH*SRADII.length;
    let c;
    try { c = new OffscreenCanvas(W,H); } catch(e) { c=document.createElement('canvas'); c.width=W; c.height=H; }
    const ctx = c.getContext('2d');
    SRADII.forEach((r,ri) => {
      SHUES.forEach((hue,hi) => {
        const cx=hi*SW+SW/2, cy=ri*SH+SH/2;
        /* Radial gradient — 3D ore sphere look */
        const g = ctx.createRadialGradient(cx-r*0.3,cy-r*0.35,r*0.05, cx,cy,r);
        g.addColorStop(0,   `hsl(${hue},52%,65%)`);
        g.addColorStop(0.45,`hsl(${hue},47%,44%)`);
        g.addColorStop(1,   `hsl(${hue},38%,20%)`);
        ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2);
        ctx.fillStyle=g; ctx.fill();
        /* Specular highlight */
        ctx.beginPath(); ctx.arc(cx-r*0.3,cy-r*0.32,r*0.22,0,Math.PI*2);
        ctx.fillStyle='rgba(255,255,255,0.24)'; ctx.fill();
        /* Dark rim */
        ctx.beginPath(); ctx.arc(cx,cy,r,0,Math.PI*2);
        ctx.strokeStyle=`hsl(${hue},35%,14%)`; ctx.lineWidth=0.8; ctx.stroke();
      });
    });
    atlas=c;
  }

  /* ── SimInstance ── */
  class SimInstance {
    constructor(surf) {
      this.s     = surf;
      this.cvs   = $('canvas-'+surf.id);
      this.retEl = $('ret-'   +surf.id);
      this.kpiEl = $('kpi-'  +surf.id);

      /* Fix canvas size to CSS layout size once */
      const rect = this.cvs.getBoundingClientRect();
      this.W = Math.max(Math.round(rect.width),  parseInt(this.cvs.width)  || 520);
      this.H = Math.max(Math.round(rect.height), parseInt(this.cvs.height) || 300);
      this.cvs.width  = this.W;
      this.cvs.height = this.H;
      this.ctx = this.cvs.getContext('2d', {alpha:false, desynchronized:true});

      /* Tray geometry */
      this.trayLen   = this.W * 0.82;
      this.trayH     = 10;     /* visual thickness of tray body */
      /* Pivot = left end of tray top surface in world coords */
      this.pivotX    = this.W * 0.08;
      this.pivotY    = this.H * 0.72;   /* tray sits at ~72% down, leaving space above for particles */

      this.N      = 0;
      this.buf    = null;
      this.flg    = null;
      this.retPct = 100;
      this._texC  = this._makeTex();
    }

    _makeTex() {
      /* Pre-bake surface texture strip (trayLen × trayH) */
      const W=Math.ceil(this.trayLen)+2, H=this.trayH+2;
      let tc; try { tc=new OffscreenCanvas(W,H); } catch(e){ tc=document.createElement('canvas'); tc.width=W; tc.height=H; }
      const ctx=tc.getContext('2d');
      ctx.fillStyle='#1e3354'; ctx.fillRect(0,0,W,H);
      const id=this.s.id;
      if (id==='grooved'||id==='wave') {
        ctx.strokeStyle=this.s.color+'60'; ctx.lineWidth=0.9;
        for(let x=4;x<W;x+=8){ ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+3,H);ctx.stroke(); }
      }
      if (id==='wave') {
        ctx.beginPath(); ctx.strokeStyle=this.s.color+'55'; ctx.lineWidth=2;
        for(let x=0;x<W;x++){ const y=Math.sin(x/15)*2.5+H/2; x===0?ctx.moveTo(x,y):ctx.lineTo(x,y); }
        ctx.stroke();
      }
      return tc;
    }

    init(n) {
      this.N   = n;
      this.buf = new Float32Array(n*FLEN);
      this.flg = new Int8Array(n*FILEN);
      seedReset();
      for(let i=0;i<n;i++){
        const b=i*FLEN, f=i*FILEN;
        const r   = rnd(3,7);
        /* Spawn ON the tray surface — small height above so settling is visible but quick */
        const px  = rnd(r + 4, this.trayLen - r - 8);
        const py  = r + rnd(0, 28);   /* 0-28px above surface → settles in ~0.5s */
        this.buf[b+F.PX]    = px;
        this.buf[b+F.PVX]   = 0;
        this.buf[b+F.PY]    = py;
        this.buf[b+F.PVY]   = 0;
        this.buf[b+F.R]     = r;
        this.buf[b+F.ANG]   = srnd()*Math.PI*2;
        this.buf[b+F.ALPHA] = 1;
        this.flg[f+FL.REL]  = 0;
        this.flg[f+FL.STK]  = srnd()<this.s.retRate ? 1:0;
        this.flg[f+FL.ON]   = 1;
        this.flg[f+FL.HUE]  = Math.floor(srnd()*SHUES.length);
        /* Closest radius bucket */
        let bri=0,bd=999;
        SRADII.forEach((sr,ri)=>{ const d=Math.abs(sr-r); if(d<bd){bd=d;bri=ri;} });
        this.flg[f+FL.RID]  = bri;
      }
      this.retPct=100;
    }

    /* Convert tray-frame → world canvas coords
       px = along tray (positive = rightward/downhill)
       py = above tray surface (positive = away from surface = upward in world)
       In canvas coords, Y increases downward.
       "Along tray" unit vector in world: (cosT, sinT)
       "Above tray" unit vector in world: (-sinT, cosT)  ← perpendicular, rotated 90° CCW
       So: wx = pivotX + px*cosT + py*(-sinT)
           wy = pivotY + px*sinT + py*(cosT)   ← BUT cosT is positive and py pushes upward
       Wait — when θ=0: above-tray should push particles UP (negative world-Y).
       "Up" in world = negative Y. The normal to a horizontal tray pointing up = (0,-1).
       Rotated by θ: normal = (-sinT, -cosT).
       So: wx = pivotX + px*cosT + py*(-sinT)
           wy = pivotY + px*sinT + py*(-cosT)
    */
    _world(px, py, cosT, sinT) {
      return {
        wx: this.pivotX + px*cosT - py*sinT,
        wy: this.pivotY + px*sinT - py*cosT
      };
    }

    step(dt, tiltDeg) {
      const th   = tiltDeg*(Math.PI/180);
      const sinT = Math.sin(th), cosT=Math.cos(th);
      const vib  = Math.sin(2*Math.PI*VIB_FREQ*simTime)*VIB_AMP;
      const s    = this.s;
      const gAlong = GRAV*sinT;
      const gPerp  = GRAV*cosT;
      const frFwd  = s.mu * gPerp * s.cA;
      const buf=this.buf, flg=this.flg, N=this.N;
      const tLen = this.trayLen;

      /* ── Integration ── */
      for(let i=0;i<N;i++){
        const b=i*FLEN, f=i*FILEN;
        if(!flg[f+FL.ON]){
          buf[b+F.ALPHA]=Math.max(0, buf[b+F.ALPHA]-dt*3.5);
          continue;
        }
        const r = buf[b+F.R];

        /* Release check */
        const thresh = s.relAngle + (((i*6271)%101)/101 - 0.5)*10;
        if(!flg[f+FL.REL] && !flg[f+FL.STK] && tiltDeg >= thresh) flg[f+FL.REL]=1;

        if(!flg[f+FL.REL]){
          /* SETTLING — fall toward surface under normal gravity */
          buf[b+F.PVY] += gPerp * dt;
          buf[b+F.PY]  -= buf[b+F.PVY] * dt;
          if(buf[b+F.PY] < r){
            buf[b+F.PY]  = r;
            buf[b+F.PVY] = buf[b+F.PVY]*0.12;
          }
          buf[b+F.PVX] = 0;
        } else {
          /* SLIDING — gravity along tray, Coulomb friction */
          const vx = buf[b+F.PVX];
          let ax = gAlong - Math.sign(vx === 0 ? 1 : vx) * frFwd;
          ax += vib * sinT * 0.35;
          buf[b+F.PVX] += ax * dt;
          buf[b+F.PVX] *= (1 - s.mu * 0.35 * dt);
          buf[b+F.PX]  += buf[b+F.PVX] * dt;
          buf[b+F.ANG] += buf[b+F.PVX] * 0.03;
          /* Keep particle resting on surface */
          buf[b+F.PVY] += gPerp * 0.12 * dt;
          buf[b+F.PY]  -= buf[b+F.PVY] * dt;
          if(buf[b+F.PY] < r){ buf[b+F.PY]=r; buf[b+F.PVY]=0; }
        }

        /* ── Hard boundary clamps (always, regardless of state) ── */
        /* Floor: particle can never go below the tray surface */
        if(buf[b+F.PY] < r) buf[b+F.PY] = r;
        /* Left wall — bounce */
        if(buf[b+F.PX] < r){
          buf[b+F.PX]  = r;
          buf[b+F.PVX] = Math.abs(buf[b+F.PVX]) * 0.25;
        }
        /* Right end — particle leaves tray (only if sliding off end) */
        if(buf[b+F.PX] > tLen + r && flg[f+FL.REL]){
          flg[f+FL.ON] = 0;
        }
        /* Right wall during settling — clamp in, don't fall off right edge while still stuck */
        if(!flg[f+FL.REL] && buf[b+F.PX] > tLen - r){
          buf[b+F.PX] = tLen - r;
        }
      }

      /* ── Spatial-hash collision O(n) ── */
      const cellSz = 16;
      const cells  = new Map();
      for(let i=0;i<N;i++){
        if(!flg[i*FILEN+FL.ON]) continue;
        const cx = (buf[i*FLEN+F.PX] / cellSz) | 0;
        const cy = (buf[i*FLEN+F.PY] / cellSz) | 0;
        const key = cx * 512 + cy;
        if(!cells.has(key)) cells.set(key,[]);
        cells.get(key).push(i);
      }
      /* Check own cell + right/up neighbours to avoid missing diagonal pairs */
      const offsets = [[0,0],[1,0],[0,1],[1,1],[-1,1]];
      const visited = new Uint8Array(N);
      cells.forEach((list, key)=>{
        const cx0 = (key/512)|0, cy0 = key%512;
        for(const [dx,dy] of offsets){
          const nkey = (cx0+dx)*512 + (cy0+dy);
          const nlist = cells.get(nkey);
          if(!nlist) continue;
          const isOwn = dx===0&&dy===0;
          for(let a=0;a<list.length;a++){
            const ai = list[a];
            const ab = ai*FLEN;
            const startB = isOwn ? a+1 : 0;
            for(let b2=startB;b2<nlist.length;b2++){
              const bi = nlist[b2];
              if(bi===ai) continue;
              const bb = bi*FLEN;
              const dx2 = buf[bb+F.PX]-buf[ab+F.PX];
              const dy2 = buf[bb+F.PY]-buf[ab+F.PY];
              const d2  = dx2*dx2+dy2*dy2;
              const md  = buf[ab+F.R]+buf[bb+F.R];
              if(d2 < md*md && d2 > 0.001){
                const d  = Math.sqrt(d2);
                const nx = dx2/d, ny = dy2/d;
                const ov = (md-d)*0.35;
                buf[ab+F.PX] -= nx*ov*0.5; buf[ab+F.PY] -= ny*ov*0.5;
                buf[bb+F.PX] += nx*ov*0.5; buf[bb+F.PY] += ny*ov*0.5;
                /* Clamp both back to floor immediately after collision */
                const ra=buf[ab+F.R], rb=buf[bb+F.R];
                if(buf[ab+F.PY]<ra) buf[ab+F.PY]=ra;
                if(buf[bb+F.PY]<rb) buf[bb+F.PY]=rb;
                /* Clamp to left wall */
                if(buf[ab+F.PX]<ra) buf[ab+F.PX]=ra;
                if(buf[bb+F.PX]<rb) buf[bb+F.PX]=rb;
                /* Velocity transfer */
                const rv=(buf[bb+F.PVX]-buf[ab+F.PVX])*0.1;
                buf[ab+F.PVX]+=rv; buf[bb+F.PVX]-=rv;
              }
            }
          }
        }
      });

      /* Count on-tray */
      let live=0;
      for(let i=0;i<N;i++) if(flg[i*FILEN+FL.ON]) live++;
      this.retPct = (live/N)*100;
      if(this.retEl) this.retEl.textContent = this.retPct.toFixed(0)+'%';
      if(this.kpiEl) this.kpiEl.textContent = this.retPct.toFixed(0)+'%';
    }

    draw(tiltDeg) {
      const ctx=this.ctx, W=this.W, H=this.H;
      const th=tiltDeg*(Math.PI/180);
      const cosT=Math.cos(th), sinT=Math.sin(th);

      /* Background */
      ctx.fillStyle='#0d1b30'; ctx.fillRect(0,0,W,H);

      /* Tray — pivot is at the left end of the tray TOP surface.
         Body goes downward (positive y in tray-local = below surface).
         Particles sit above (negative y in tray-local, but we use py>0 meaning above,
         so world formula uses -py for the normal direction). */
      ctx.setTransform(cosT, sinT, -sinT, cosT, this.pivotX, this.pivotY);
      /* Tray steel body below the surface */
      ctx.fillStyle='#1e3354';
      ctx.fillRect(0, 0, this.trayLen, this.trayH);
      ctx.drawImage(this._texC, 0, 0, this.trayLen, this.trayH);
      /* Surface top edge highlight */
      ctx.strokeStyle=this.s.color+'70'; ctx.lineWidth=1.8;
      ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(this.trayLen,0); ctx.stroke();
      /* Left wall — extends upward from surface (negative y = above surface in this frame) */
      ctx.fillStyle='#2a3f5e';
      ctx.fillRect(-6, -50, 6, this.trayH+50);
      ctx.setTransform(1,0,0,1,0,0);

      /* Particles */
      const buf=this.buf, flg=this.flg;
      for(let i=0;i<this.N;i++){
        const b=i*FLEN, fi=i*FILEN;
        const alpha=buf[b+F.ALPHA];
        if(alpha<0.02) continue;
        const px=buf[b+F.PX], py=buf[b+F.PY], r=buf[b+F.R];
        const ang=buf[b+F.ANG];
        /* World position — py above surface means subtract from world-Y normal */
        const wx = this.pivotX + px*cosT - py*sinT;
        const wy = this.pivotY + px*sinT - py*cosT;
        ctx.globalAlpha=alpha;
        if(atlas){
          const hi=flg[fi+FL.HUE], ri=flg[fi+FL.RID];
          const d=r*2+2, hw=d/2;
          const ca=Math.cos(ang), sa=Math.sin(ang);
          ctx.setTransform(ca,sa,-sa,ca,wx,wy);
          ctx.drawImage(atlas, hi*SW, ri*SH, SW,SH, -hw,-hw, d,d);
          ctx.setTransform(1,0,0,1,0,0);
        } else {
          ctx.fillStyle='hsl(28,45%,42%)';
          ctx.beginPath(); ctx.arc(wx,wy,r,0,Math.PI*2); ctx.fill();
        }
        /* Velocity streak — trails behind in the uphill direction */
        if(flg[fi+FL.REL]&&flg[fi+FL.ON]&&buf[b+F.PVX]>20){
          const spd=buf[b+F.PVX], len=Math.min(spd*1.1,20);
          ctx.globalAlpha=Math.min(spd/90,0.4);
          ctx.strokeStyle='#38bdf8'; ctx.lineWidth=1;
          ctx.beginPath(); ctx.moveTo(wx,wy);
          /* Trail goes uphill = opposite of along-tray direction */
          ctx.lineTo(wx - cosT*len, wy - sinT*len); ctx.stroke();
        }
      }
      ctx.globalAlpha=1;

      /* Tilt gauge */
      ctx.setTransform(1,0,0,1,28,H-28);
      ctx.strokeStyle='rgba(80,110,160,0.45)'; ctx.lineWidth=1;
      ctx.beginPath(); ctx.arc(0,0,15,-Math.PI,0); ctx.stroke();
      ctx.strokeStyle=this.s.color; ctx.lineWidth=2.2;
      ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(14*Math.cos(-th),-14*Math.sin(-th)); ctx.stroke();
      ctx.setTransform(1,0,0,1,0,0);
      ctx.fillStyle='#5a7090'; ctx.font='700 9px JetBrains Mono,monospace'; ctx.textAlign='center';
      ctx.fillText(tiltDeg.toFixed(0)+'°',28,H-9);

      /* HUD stats */
      let live=0,stk=0;
      for(let i=0;i<this.N;i++){if(flg[i*FILEN+FL.ON]){live++;if(!flg[i*FILEN+FL.REL])stk++;}}
      ctx.fillStyle='rgba(255,255,255,0.28)'; ctx.font='500 8.5px JetBrains Mono,monospace'; ctx.textAlign='right';
      ctx.fillText('on:'+live+' stuck:'+stk, W-8,14);
    }
  }


  /* ── Retention chart ── */
  let chartCtx=null, chartW=0, chartH=0, chartBg=null;

  function initChartCanvas(){
    const c=$('chart-retention'); if(!c) return;
    const rect=c.getBoundingClientRect();
    chartW=Math.round(rect.width)||parseInt(c.width)||800;
    chartH=Math.round(rect.height)||parseInt(c.height)||260;
    c.width=chartW; c.height=chartH;
    chartCtx=c.getContext('2d',{willReadFrequently:true});
  }

  function buildChartBg(){
    if(!chartCtx) return;
    const ctx=chartCtx,W=chartW,H=chartH;
    const pad={t:22,r:72,b:38,l:46}, pw=W-pad.l-pad.r, ph=H-pad.t-pad.b;
    ctx.fillStyle='#fff'; ctx.fillRect(0,0,W,H);
    const xS=pad.l+pw*(T_SETTLE/T_END), xT=pad.l+pw*(T_TILT_END/T_END);
    ctx.fillStyle='rgba(34,197,94,0.05)';  ctx.fillRect(pad.l,pad.t,xS-pad.l,ph);
    ctx.fillStyle='rgba(245,158,11,0.06)'; ctx.fillRect(xS,pad.t,xT-xS,ph);
    ctx.fillStyle='rgba(239,68,68,0.05)';  ctx.fillRect(xT,pad.t,pad.l+pw-xT,ph);
    ctx.strokeStyle='rgba(20,38,66,0.07)'; ctx.lineWidth=1;
    [0,25,50,75,100].forEach(v=>{
      const y=pad.t+ph*(1-v/100);
      ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(pad.l+pw,y);ctx.stroke();
      ctx.fillStyle='#8494a7'; ctx.font='500 9.5px JetBrains Mono,monospace'; ctx.textAlign='right';
      ctx.fillText(v+'%',pad.l-6,y+3);
    });
    [0,2,4,6,8,10,12].forEach(t=>{
      const x=pad.l+pw*(t/T_END);
      ctx.beginPath();ctx.moveTo(x,pad.t);ctx.lineTo(x,pad.t+ph);ctx.stroke();
      ctx.fillStyle='#8494a7'; ctx.textAlign='center';
      ctx.fillText(t+'s',x,H-pad.b+14);
    });
    ctx.font='600 9.5px Inter,sans-serif'; ctx.textAlign='center';
    ctx.fillStyle='rgba(34,197,94,0.75)';  ctx.fillText('Settling',        (pad.l+xS)/2,pad.t+12);
    ctx.fillStyle='rgba(245,158,11,0.75)'; ctx.fillText('Tilting 0→45°',   (xS+xT)/2,   pad.t+12);
    ctx.fillStyle='rgba(239,68,68,0.75)';  ctx.fillText('Hold 45°',        (xT+pad.l+pw)/2,pad.t+12);
    chartBg=ctx.getImageData(0,0,W,H);
  }

  function drawRetChart(){
    if(!chartCtx||retHistory.length<2) return;
    const ctx=chartCtx,W=chartW,H=chartH;
    const pad={t:22,r:72,b:38,l:46}, pw=W-pad.l-pad.r, ph=H-pad.t-pad.b;
    if(chartBg) ctx.putImageData(chartBg,0,0);
    else { ctx.fillStyle='#fff'; ctx.fillRect(0,0,W,H); }
    const COLS=['#ef4444','#3b82f6','#22c55e'], LABS=['Flat','V-Grooves','G+Waves'];
    const hist=retHistory, n=hist.length;
    for(let si=0;si<3;si++){
      ctx.beginPath();
      for(let k=0;k<n;k++){
        const x=pad.l+pw*(hist[k].t/T_END), y=pad.t+ph*(1-hist[k].vals[si]/100);
        k===0?ctx.moveTo(x,y):ctx.lineTo(x,y);
      }
      ctx.lineTo(pad.l+pw*(hist[n-1].t/T_END),pad.t+ph);
      ctx.lineTo(pad.l+pw*(hist[0].t/T_END),pad.t+ph);
      ctx.closePath(); ctx.fillStyle=COLS[si]+'14'; ctx.fill();
      ctx.beginPath();
      for(let k=0;k<n;k++){
        const x=pad.l+pw*(hist[k].t/T_END), y=pad.t+ph*(1-hist[k].vals[si]/100);
        k===0?ctx.moveTo(x,y):ctx.lineTo(x,y);
      }
      ctx.strokeStyle=COLS[si]; ctx.lineWidth=2; ctx.lineJoin='round'; ctx.stroke();
      const last=hist[n-1];
      const ex=pad.l+pw*(Math.min(last.t,T_END)/T_END)+5;
      const ey=pad.t+ph*(1-last.vals[si]/100);
      ctx.fillStyle=COLS[si]; ctx.font='700 10.5px JetBrains Mono,monospace'; ctx.textAlign='left';
      ctx.fillText(LABS[si]+': '+last.vals[si].toFixed(0)+'%',ex,ey+4);
    }
  }

  /* ── Surface cross-sections ── */
  function drawTextures(){
    const cfgs=[
      {id:'tex-flat',    color:'#ef4444', p:()=>0},
      {id:'tex-grooved', color:'#3b82f6', p:x=>{const q=(x%10)/10;return q<0.5?q*8:(1-q)*8;}},
      {id:'tex-wave',    color:'#22c55e', p:x=>{const q=(x%10)/10;const g=q<0.5?q*8:(1-q)*8;return g+Math.sin(x/18)*2.2;}},
    ];
    cfgs.forEach(cfg=>{
      const c=$(cfg.id); if(!c) return;
      const W=c.offsetWidth||parseInt(c.width)||400;
      const H=c.offsetHeight||parseInt(c.height)||160;
      c.width=W; c.height=H;
      const ctx=c.getContext('2d');
      ctx.fillStyle='#0d1b30'; ctx.fillRect(0,0,W,H);
      const baseY=H*0.65, sx=W/64, sy=14;
      ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(W,0); ctx.lineTo(W,baseY);
      for(let x=64;x>=0;x-=0.5) ctx.lineTo(x*sx,baseY-cfg.p(x)*sy);
      ctx.closePath();
      const og=ctx.createLinearGradient(0,0,0,baseY);
      og.addColorStop(0,'rgba(160,85,15,0.12)'); og.addColorStop(1,'transparent');
      ctx.fillStyle=og; ctx.fill();
      ctx.beginPath(); ctx.moveTo(0,baseY);
      for(let x=0;x<=64;x+=0.5) ctx.lineTo(x*sx,baseY-cfg.p(x)*sy);
      ctx.lineTo(W,H); ctx.lineTo(0,H); ctx.closePath();
      ctx.fillStyle='#1e3354'; ctx.fill();
      ctx.beginPath();
      for(let x=0;x<=64;x+=0.3){
        const y=baseY-cfg.p(x)*sy;
        x===0?ctx.moveTo(x*sx,y):ctx.lineTo(x*sx,y);
      }
      ctx.strokeStyle=cfg.color; ctx.lineWidth=2.5; ctx.stroke();
      if(cfg.id!=='tex-flat'){
        ctx.strokeStyle='rgba(0,210,255,0.4)'; ctx.lineWidth=1;
        for(let x=8;x<60;x+=10){
          const px=x*sx, py=baseY-cfg.p(x)*sy-10;
          ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+9,py-3);ctx.stroke();
          ctx.beginPath();ctx.moveTo(px+9,py-3);ctx.lineTo(px+6,py+2);ctx.stroke();
        }
        ctx.fillStyle='rgba(0,210,255,0.6)'; ctx.font='600 8.5px JetBrains Mono,monospace'; ctx.textAlign='left';
        ctx.fillText('air gap',10*sx,baseY-cfg.p(10)*sy-13);
      }
      ctx.fillStyle='rgba(148,163,184,0.6)'; ctx.font='500 8.5px JetBrains Mono,monospace'; ctx.textAlign='right';
      ctx.fillText('cross-section ×8',W-4,H-4);
    });
  }

  /* ── Results ── */
  function updateResults(){
    const vals=sims.map(s=>s.retPct);
    ['flat','grooved','wave'].forEach((id,i)=>{
      const f=$('final-'+id),b=$('bar-'+id);
      if(f) f.textContent=vals[i].toFixed(1)+'%';
      if(b) b.style.width=Math.min(vals[i],100)+'%';
    });
    if(simTime>5){
      const rs=$('reduction-summary'); if(rs) rs.style.display='block';
      const base=Math.max(vals[0],0.1);
      const rg=$('red-grooved'),rw=$('red-wave');
      if(rg) rg.textContent=Math.max(0,((base-vals[1])/base*100)).toFixed(0)+'%';
      if(rw) rw.textContent=Math.max(0,((base-vals[2])/base*100)).toFixed(0)+'%';
    }
  }

  /* ── UI ── */
  function setStatus(txt,r){
    const d=$('status-dot'),t=$('status-text');
    if(d) d.className='sim-status-dot'+(r?' running':'');
    if(t) t.textContent=txt;
  }
  function updatePhase(){
    const td=tiltAt(simTime);
    const kt=$('kpi-time'),kp=$('kpi-phase'),tl=$('tilt-display');
    if(kt) kt.textContent=simTime.toFixed(1)+'s';
    if(tl) tl.textContent=td.toFixed(0)+'°';
    if(kp) kp.textContent=simTime<T_SETTLE?'Settling':simTime<T_TILT_END?'Tilting → 45°':'Hold at 45°';
  }

  /* ── Loop ── */
  function frame(ts){
    if(!running||paused) return;
    const el=(ts-lastTs)/1000; lastTs=ts;
    const dt=Math.min(el,0.033)*speed;
    simTime+=dt; frameCount++;
    if(simTime>=T_END){
      simTime=T_END; running=false; setStatus('Complete',false);
      const bs=$('btn-start'),bp=$('btn-pause');
      if(bs) bs.disabled=false; if(bp) bp.disabled=true;
    }
    const td=tiltAt(simTime);
    updatePhase();
    sims.forEach(sim=>{ sim.step(dt,td); sim.draw(td); });
    retHistory.push({t:simTime,vals:sims.map(s=>s.retPct)});
    if(frameCount%6===0){ drawRetChart(); updateResults(); }
    if(running) animId=requestAnimationFrame(frame);
  }

  /* ── Init / Start / Pause / Reset ── */
  function initAll(){
    buildAtlas();
    sims=SURFACES.map(s=>new SimInstance(s));
    sims.forEach(s=>s.init(NUM_P));
    sims.forEach(s=>s.draw(0));
    initChartCanvas(); buildChartBg(); drawRetChart();
    drawTextures(); updateResults();
  }
  function startSim(){
    if(running&&!paused) return;
    if(paused){ paused=false; }
    else { simTime=0;retHistory=[];frameCount=0;initAll(); }
    running=true; setStatus('Running',true);
    const bs=$('btn-start'),bp=$('btn-pause');
    if(bs) bs.disabled=true; if(bp) bp.disabled=false;
    lastTs=performance.now(); animId=requestAnimationFrame(frame);
  }
  function pauseSim(){
    paused=true; setStatus('Paused',false);
    const bs=$('btn-start'),bp=$('btn-pause');
    if(bs) bs.disabled=false; if(bp) bp.disabled=true;
  }
  function resetSim(){
    running=false;paused=false;simTime=0;
    if(animId) cancelAnimationFrame(animId);
    retHistory=[];frameCount=0; setStatus('Ready',false);
    const bs=$('btn-start'),bp=$('btn-pause');
    if(bs) bs.disabled=false; if(bp) bp.disabled=true;
    const rs=$('reduction-summary'); if(rs) rs.style.display='none';
    initAll(); updatePhase();
  }

  /* ── Boot ── */
  document.addEventListener('DOMContentLoaded',()=>{
    const bs=$('btn-start'),bp=$('btn-pause'),br=$('btn-reset');
    const sl=$('speed-slider'),pc=$('particle-count');
    if(bs) bs.addEventListener('click',startSim);
    if(bp) bp.addEventListener('click',pauseSim);
    if(br) br.addEventListener('click',resetSim);
    if(sl) sl.addEventListener('input',e=>{
      speed=parseFloat(e.target.value);
      const sv=$('speed-val'); if(sv) sv.textContent=speed+'×';
    });
    if(pc) pc.addEventListener('change',e=>{ NUM_P=parseInt(e.target.value); resetSim(); });
    initAll();
    window.addEventListener('resize',()=>{
      if(!running){ sims.forEach(s=>s.draw(tiltAt(simTime))); drawRetChart(); drawTextures(); }
    });
  });

})();
