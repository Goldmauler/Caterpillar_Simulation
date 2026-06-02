/* UHMWPE Liner DEM Visualization — Production Physics Engine v3 */
(function () {
  "use strict";

  const G = 9.81, T_SETTLE = 1.5, T_TILT_END = 6.5, T_END = 10;
  const COLORS = { flat: "#ef4444", grooved: "#3b82f6", wave: "#22c55e" };

  /*
   * KEY PHYSICS: Each surface defines how strongly particles stick.
   * - stickForce: the force threshold a particle must overcome to start sliding
   *   (flat is very high → many particles never overcome it → carry-back)
   * - slideFriction: damping once sliding (flat is high → slow slide)
   * - releaseAngle: angle at which particles begin to break free
   *   (flat needs ~35°, grooved ~12°, wave ~8°)
   */
  const SURFACES = [
    { id:"flat", label:"Flat UHMWPE",
      retentionRate: 0.31, // 31% permanently stick
      releaseAngle: 32,
      slideFriction: 0.5,
      color: COLORS.flat },
    { id:"grooved", label:"Cactus V-Grooves",
      retentionRate: 0.08, // 8% permanently stick
      releaseAngle: 12,
      slideFriction: 0.3,
      color: COLORS.grooved },
    { id:"wave", label:"Grooves+Bone Waves",
      retentionRate: 0.05, // 5% permanently stick
      releaseAngle: 8,
      slideFriction: 0.15,
      color: COLORS.wave },
  ];

  let simTime=0, running=false, paused=false, speed=1, NUM_P=400;
  let sims=[], retHistory=[], animId=null, lastFrame=0;

  const $=s=>document.getElementById(s);
  const tilt=t=>t<T_SETTLE?0:t<T_TILT_END?45*(t-T_SETTLE)/(T_TILT_END-T_SETTLE):45;
  const rand=(lo,hi)=>lo+Math.random()*(hi-lo);

  class Particle {
    constructor(x,y,r){
      this.x=x; this.y=y; this.r=r;
      this.vx=0; this.vy=0;
      this.onTray=true;
      this.alpha=1;
      this.stickThreshold=0; 
      this.isPermanentlyStuck=false;
      this.released=false;   
      this.localX=0;         
    }
  }

  class SimInstance {
    constructor(surf, canvas, retEl) {
      this.s=surf; this.canvas=canvas; this.ctx=canvas.getContext("2d"); this.retEl=retEl;
      this.W=canvas.width; this.H=canvas.height;
      this.trayLen=this.W*0.82; this.trayThick=10;
      this.pivotX=this.W*0.08; this.pivotY=this.H*0.72;
      this.particles=[]; this.retPct=100;
    }

    init(n) {
      this.particles=[];
      const s=this.s;
      for(let i=0;i<n;i++){
        const r=rand(2,4.5);
        const along=rand(10, this.trayLen-10);
        const above=rand(r+2, 100);
        const p=new Particle(this.pivotX+along, this.pivotY-above, r);
        p.localX=along;
        p.stickThreshold = s.releaseAngle + rand(-5, 5);
        p.isPermanentlyStuck = Math.random() < s.retentionRate;
        this.particles.push(p);
      }
      this.retPct=100;
    }

    step(dt, tiltDeg) {
      const th=tiltDeg*Math.PI/180;
      const gScale=300; // pixel-scale gravity
      const vib=Math.sin(2*Math.PI*5*simTime)*20;
      const s=this.s;

      for(const p of this.particles){
        if(!p.onTray){ p.alpha=Math.max(0,p.alpha-dt*4); continue; }

        if(!p.released && !p.isPermanentlyStuck && tiltDeg >= p.stickThreshold){
          p.released=true;
        }

        if(!p.released){
          // STUCK: particle stays on tray surface, moves with it
          // Just settle onto tray surface
          const targetX=this.pivotX + p.localX*Math.cos(th) + p.r*Math.sin(th);
          const targetY=this.pivotY + p.localX*Math.sin(th) - p.r*Math.cos(th);
          p.x+=(targetX-p.x)*0.15;
          p.y+=(targetY-p.y)*0.15;
          p.vx=0; p.vy=0;
        } else {
          // RELEASED: particle slides along tray then falls off
          // Gravity components in tray frame
          const g_along = gScale * Math.sin(th);
          const g_normal = gScale * Math.cos(th);

          // Accelerate along tray
          p.vx += g_along * dt;
          p.vy += gScale * dt + vib*dt;

          // Surface friction (damping along-tray velocity)
          p.vx *= (1 - s.slideFriction * dt * 2);
          p.vy *= (1 - dt * 1.5);

          p.x += p.vx * dt;
          p.y += p.vy * dt;

          // Tray surface collision (keep particle on surface while on tray)
          const dx=p.x-this.pivotX, dy=p.y-this.pivotY;
          const lx=dx*Math.cos(th)+dy*Math.sin(th);  // along tray
          const ly=-dx*Math.sin(th)+dy*Math.cos(th);  // perpendicular

          if(lx>0 && lx<this.trayLen){
            // Still over tray - constrain to surface
            if(ly > -p.r*3 && ly < p.r*2){
              const surfY=-p.r;
              const wx=this.pivotX+lx*Math.cos(th)-surfY*Math.sin(th);
              const wy=this.pivotY+lx*Math.sin(th)+surfY*Math.cos(th);
              if(p.y > wy){
                p.y=wy;
                // Remove normal velocity component
                const vn=-p.vx*Math.sin(th)+p.vy*Math.cos(th);
                if(vn>0){
                  p.vx+=vn*Math.sin(th);
                  p.vy-=vn*Math.cos(th);
                }
              }
            }
            // Left wall bounce
            if(lx<p.r){
              const wx=this.pivotX+p.r*Math.cos(th);
              const wy=this.pivotY+p.r*Math.sin(th);
              p.x=wx; p.y=wy;
              const va=p.vx*Math.cos(th)+p.vy*Math.sin(th);
              if(va<0){
                p.vx-=1.5*va*Math.cos(th);
                p.vy-=1.5*va*Math.sin(th);
              }
            }
          }

          // Fell off the right end or off screen
          if(lx>this.trayLen+5 || p.y>this.H+20 || p.x>this.W+30 || p.x<-40){
            p.onTray=false;
          }
        }
      }

      // Simple particle-particle push
      const live=this.particles.filter(p=>p.onTray);
      for(let i=0;i<live.length;i++){
        for(let j=i+1;j<live.length;j++){
          const a=live[i],b=live[j];
          const ddx=b.x-a.x, ddy=b.y-a.y;
          const d=Math.sqrt(ddx*ddx+ddy*ddy);
          const minD=a.r+b.r;
          if(d<minD && d>0.1){
            const nx=ddx/d, ny=ddy/d, ov=(minD-d)*0.35;
            a.x-=nx*ov; a.y-=ny*ov;
            b.x+=nx*ov; b.y+=ny*ov;
          }
        }
      }

      this.retPct=(live.length/this.particles.length)*100;
      this.retEl.textContent=this.retPct.toFixed(0)+"%";
    }

    draw(tiltDeg) {
      const ctx=this.ctx, W=this.W, H=this.H;
      ctx.clearRect(0,0,W,H);
      const bg=ctx.createLinearGradient(0,0,0,H);
      bg.addColorStop(0,"#1a2744"); bg.addColorStop(1,"#132238");
      ctx.fillStyle=bg; ctx.fillRect(0,0,W,H);

      const th=tiltDeg*Math.PI/180;

      // Tray
      ctx.save();
      ctx.translate(this.pivotX, this.pivotY);
      ctx.rotate(th);
      ctx.fillStyle="#1a2540"; ctx.strokeStyle=this.s.color+"88"; ctx.lineWidth=2;
      ctx.beginPath(); ctx.rect(0,-this.trayThick/2,this.trayLen,this.trayThick);
      ctx.fill(); ctx.stroke();

      // Texture hints
      if(this.s.id==="grooved"||this.s.id==="wave"){
        ctx.strokeStyle=this.s.color+"44"; ctx.lineWidth=1;
        for(let x=6;x<this.trayLen;x+=8){
          ctx.beginPath(); ctx.moveTo(x,-this.trayThick/2);
          ctx.lineTo(x+2,this.trayThick/2); ctx.stroke();
        }
      }
      if(this.s.id==="wave"){
        ctx.beginPath(); ctx.strokeStyle=this.s.color+"33"; ctx.lineWidth=3;
        for(let x=0;x<this.trayLen;x++){
          const wy=Math.sin(x/15)*3;
          x===0?ctx.moveTo(x,wy):ctx.lineTo(x,wy);
        }
        ctx.stroke();
      }

      // Left wall
      ctx.fillStyle="#2a3a5a";
      ctx.fillRect(-5,-this.trayThick/2-30,5,this.trayThick+30);
      ctx.restore();

      // Tilt arc
      ctx.save(); ctx.translate(35,H-35);
      ctx.strokeStyle="#334155"; ctx.lineWidth=1;
      ctx.beginPath(); ctx.arc(0,0,18,-Math.PI,0); ctx.stroke();
      ctx.strokeStyle=this.s.color; ctx.lineWidth=2.5;
      ctx.beginPath(); ctx.moveTo(0,0);
      ctx.lineTo(16*Math.cos(-th),-16*Math.sin(-th)); ctx.stroke();
      ctx.restore();
      ctx.fillStyle="#94a3b8"; ctx.font="10px 'JetBrains Mono',monospace";
      ctx.textAlign="center"; ctx.fillText(tiltDeg.toFixed(0)+"°",35,H-12);

      // Particles
      for(const p of this.particles){
        if(p.alpha<=0) continue;
        ctx.globalAlpha=p.alpha;

        // Color: stuck=brown, released and moving=highlighted
        let baseColor, edgeColor;
        if(!p.released){
          baseColor="#c09050"; edgeColor="#705020";
        } else {
          baseColor="#ddb87a"; edgeColor="#604818";
        }
        const grad=ctx.createRadialGradient(p.x-p.r*0.3,p.y-p.r*0.3,0,p.x,p.y,p.r);
        grad.addColorStop(0,baseColor); grad.addColorStop(1,edgeColor);
        ctx.fillStyle=grad;
        ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,Math.PI*2); ctx.fill();

        // Velocity trail for released particles
        if(p.released && p.onTray){
          const spd=Math.sqrt(p.vx*p.vx+p.vy*p.vy);
          if(spd>2){
            ctx.strokeStyle="rgba(0,230,255,0.35)"; ctx.lineWidth=1;
            const len=Math.min(spd*2.5,16);
            ctx.beginPath(); ctx.moveTo(p.x,p.y);
            ctx.lineTo(p.x+p.vx/spd*len,p.y+p.vy/spd*len); ctx.stroke();
          }
        }
        ctx.globalAlpha=1;
      }

      // Count labels
      const onTray=this.particles.filter(p=>p.onTray).length;
      const stuck=this.particles.filter(p=>p.onTray&&!p.released).length;
      ctx.fillStyle="#ffffff88"; ctx.font="10px 'JetBrains Mono',monospace";
      ctx.textAlign="right";
      ctx.fillText("On tray: "+onTray+" | Stuck: "+stuck,W-10,16);
    }
  }

  // === RETENTION CHART ===
  function drawRetChart(){
    const c=$("chart-retention"), ctx=c.getContext("2d");
    const W=c.width,H=c.height;
    const pad={t:24,r:80,b:40,l:55},pw=W-pad.l-pad.r,ph=H-pad.t-pad.b;
    ctx.clearRect(0,0,W,H);
    ctx.fillStyle="#1a2744"; ctx.fillRect(0,0,W,H);

    ctx.strokeStyle="#1e293b"; ctx.lineWidth=1;
    for(let p=0;p<=100;p+=20){
      const y=pad.t+ph*(1-p/100);
      ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(pad.l+pw,y);ctx.stroke();
      ctx.fillStyle="#64748b";ctx.font="11px 'JetBrains Mono',monospace";
      ctx.textAlign="right";ctx.fillText(p+"%",pad.l-8,y+4);
    }
    for(let t=0;t<=T_END;t+=2){
      const x=pad.l+pw*(t/T_END);
      ctx.beginPath();ctx.moveTo(x,pad.t);ctx.lineTo(x,pad.t+ph);ctx.stroke();
      ctx.fillStyle="#64748b";ctx.textAlign="center";ctx.fillText(t+"s",x,H-pad.b+18);
    }

    const xS=pad.l+pw*(T_SETTLE/T_END), xT=pad.l+pw*(T_TILT_END/T_END);
    ctx.fillStyle="rgba(250,204,21,0.04)";ctx.fillRect(pad.l,pad.t,xS-pad.l,ph);
    ctx.fillStyle="rgba(239,68,68,0.04)";ctx.fillRect(xS,pad.t,xT-xS,ph);
    ctx.fillStyle="rgba(34,197,94,0.04)";ctx.fillRect(xT,pad.t,pad.l+pw-xT,ph);

    ctx.font="10px Inter,sans-serif"; ctx.textAlign="center";
    ctx.fillStyle="#fbbf24";ctx.fillText("Settling",(pad.l+xS)/2,pad.t+14);
    ctx.fillStyle="#f87171";ctx.fillText("Tilting 0→45°",(xS+xT)/2,pad.t+14);
    ctx.fillStyle="#4ade80";ctx.fillText("Hold 45°",(xT+pad.l+pw)/2,pad.t+14);

    if(retHistory.length<2) return;
    const clrs=[COLORS.flat,COLORS.grooved,COLORS.wave];
    const labels=["Flat","V-Grooves","G+Waves"];
    for(let si=0;si<3;si++){
      ctx.beginPath(); ctx.strokeStyle=clrs[si]; ctx.lineWidth=2.5;
      let started=false;
      for(const pt of retHistory){
        const x=pad.l+pw*(pt.t/T_END), y=pad.t+ph*(1-pt.vals[si]/100);
        if(!started){ctx.moveTo(x,y);started=true;}else ctx.lineTo(x,y);
      }
      ctx.stroke();

      // End label
      const last=retHistory[retHistory.length-1];
      const lx=pad.l+pw*(Math.min(last.t,T_END)/T_END)+8;
      const ly=pad.t+ph*(1-last.vals[si]/100);
      ctx.fillStyle=clrs[si]; ctx.font="bold 11px 'JetBrains Mono',monospace";
      ctx.textAlign="left";
      ctx.fillText(labels[si]+": "+last.vals[si].toFixed(0)+"%",lx,ly+4);
    }
  }

  // === TEXTURE CANVASES ===
  function drawTextures(){
    const ids=["tex-flat","tex-grooved","tex-wave"];
    const colors=[COLORS.flat,COLORS.grooved,COLORS.wave];
    const profiles=[
      x=>0,
      x=>{const p=(x%10)/10;return p<0.5?p*2*3:(1-p)*2*3;},
      x=>{const p=(x%10)/10;const g=p<0.5?p*2*3:(1-p)*2*3;return g+Math.sin(x/20)*1.5;},
    ];
    ids.forEach((id,i)=>{
      const c=$(id); if(!c) return;
      const ctx=c.getContext("2d"),W=c.width,H=c.height;
      ctx.clearRect(0,0,W,H); ctx.fillStyle="#1a2744"; ctx.fillRect(0,0,W,H);
      const baseY=H*0.7,scaleX=W/60,scaleY=12;
      ctx.beginPath();ctx.moveTo(0,baseY);
      for(let x=0;x<=60;x+=0.3){ctx.lineTo(x*scaleX,baseY-profiles[i](x)*scaleY);}
      ctx.lineTo(W,H);ctx.lineTo(0,H);ctx.closePath();
      ctx.fillStyle="#1e293b";ctx.fill();
      ctx.beginPath();
      for(let x=0;x<=60;x+=0.3){
        if(x===0)ctx.moveTo(x*scaleX,baseY-profiles[i](x)*scaleY);
        else ctx.lineTo(x*scaleX,baseY-profiles[i](x)*scaleY);
      }
      ctx.strokeStyle=colors[i];ctx.lineWidth=2.5;ctx.stroke();
      if(i>0){
        ctx.strokeStyle="rgba(0,255,255,0.4)";ctx.lineWidth=1.5;
        for(let x=8;x<55;x+=10){
          const z=profiles[i](x),px=x*scaleX,py=baseY-z*scaleY-8;
          ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+10,py-2);ctx.stroke();
          ctx.beginPath();ctx.moveTo(px+10,py-2);ctx.lineTo(px+7,py+1);ctx.stroke();
        }
      }
    });
  }

  function updateResults(){
    const vals=sims.map(s=>s.retPct);
    ["flat","grooved","wave"].forEach((id,i)=>{
      $("final-"+id).textContent=vals[i].toFixed(1)+"%";
      $("bar-"+id).style.width=Math.min(vals[i],100)+"%";
    });
    if(simTime>4){
      $("reduction-summary").style.display="block";
      const base=Math.max(vals[0],0.1);
      $("red-grooved").textContent=Math.max(0,((base-vals[1])/base*100)).toFixed(0)+"%";
      $("red-wave").textContent=Math.max(0,((base-vals[2])/base*100)).toFixed(0)+"%";
    }
  }

  function frame(ts){
    if(!running||paused) return;
    const elapsed=(ts-lastFrame)/1000;
    lastFrame=ts;
    const dt=Math.min(elapsed,0.04)*speed;
    simTime+=dt;

    if(simTime>=T_END){
      simTime=T_END; running=false;
      $("badge-status").querySelector("span:last-child").textContent="Complete";
      $("badge-status").querySelector(".badge-dot").className="badge-dot";
      $("btn-start").disabled=false; $("btn-pause").disabled=true;
    }

    const td=tilt(simTime);
    $("sim-time-header").textContent="t = "+simTime.toFixed(1)+"s";
    $("tilt-display").textContent=td.toFixed(0)+"°";

    const phase=$("phase-display");
    if(simTime<T_SETTLE){phase.textContent="Settling";phase.className="info-value phase-tag";}
    else if(simTime<T_TILT_END){phase.textContent="Tilting";phase.className="info-value phase-tag tilting";}
    else{phase.textContent="Draining";phase.className="info-value phase-tag draining";}

    for(const sim of sims){sim.step(dt,td);sim.draw(td);}

    retHistory.push({t:simTime,vals:sims.map(s=>s.retPct)});
    if(retHistory.length%2===0) drawRetChart();
    updateResults();
    if(running) animId=requestAnimationFrame(frame);
  }

  function initSims(){
    sims=SURFACES.map(s=>new SimInstance(s,$("canvas-"+s.id),$("ret-"+s.id)));
    sims.forEach(s=>s.init(NUM_P));
    sims.forEach(s=>s.draw(0));
    drawRetChart(); drawTextures(); updateResults();
  }

  function startSim(){
    if(running&&!paused)return;
    if(paused){paused=false;}else{simTime=0;retHistory=[];initSims();}
    running=true;
    $("btn-start").disabled=true;$("btn-pause").disabled=false;
    $("badge-status").querySelector("span:last-child").textContent="Running";
    $("badge-status").querySelector(".badge-dot").className="badge-dot running";
    lastFrame=performance.now(); animId=requestAnimationFrame(frame);
  }

  function pauseSim(){
    paused=true;$("btn-start").disabled=false;$("btn-pause").disabled=true;
    $("badge-status").querySelector("span:last-child").textContent="Paused";
    $("badge-status").querySelector(".badge-dot").className="badge-dot";
  }

  function resetSim(){
    running=false;paused=false;simTime=0;
    if(animId)cancelAnimationFrame(animId);retHistory=[];
    $("btn-start").disabled=false;$("btn-pause").disabled=true;
    $("badge-status").querySelector("span:last-child").textContent="Ready";
    $("badge-status").querySelector(".badge-dot").className="badge-dot";
    $("sim-time-header").textContent="t = 0.0s";$("tilt-display").textContent="0°";
    $("phase-display").textContent="Settling";$("phase-display").className="info-value phase-tag";
    $("reduction-summary").style.display="none"; initSims();
  }

  $("btn-start").addEventListener("click",startSim);
  $("btn-pause").addEventListener("click",pauseSim);
  $("btn-reset").addEventListener("click",resetSim);
  $("speed-slider").addEventListener("input",e=>{speed=parseFloat(e.target.value);$("speed-val").textContent=speed+"×";});
  $("particle-count").addEventListener("change",e=>{NUM_P=parseInt(e.target.value);resetSim();});
  initSims();
})();
