// Indexed pixel fields, curved scan lines and independent palette cycles.
// All textures are generated here. No game RNG, external images or animation timers.
(function () {
  "use strict";
  const tau = 2 * Math.PI;
  const {sin,cos,min,max,abs,hypot,atan2,floor} = Math;
  const rows = ["showcase","stage","backstage"];
  const zoneColors = ["#ffdd65","#ff6aba","#48ffed"];
  const gold = "#ffdd75", ice = "#8aefff", white = "#ffffed";
  // Each street has two ordinary shops and a Boss. The final color lights
  // the second drifting field and the rim of the arena.
  const inks = [
    "220f32 511346 912359 e94b69 ff994a a93648 571835 331032 ffe49b",
    "281127 511536 9c2a48 f37a48 ffb94b ad4b59 6c2957 331135 ff86af",
    "180822 500832 9e103b e62c30 ffad3a de4828 742159 381049 ffea86",
    "061433 0c3452 086477 14a79a 83e5a9 218a86 174875 181948 61ffee",
    "0e1438 113759 187196 33bab2 f3cc64 9b8540 136064 093847 61f8ff",
    "040e22 072742 14508d 1582aa 34f9cc 1ca78e 106252 0f3448 a8f2ff",
    "1a0c3a 3d1874 873ab0 e44198 f984bb 9c2c80 511174 290d53 6eeaff",
    "191045 31329b 406add 65d9ef 8a65ea c741bc 89218e 400f6a ff85d9",
    "18052f 410860 6e1381 db148a ff679f a02bb4 4722a0 181353 72deff",
    "031b39 083769 1265a0 2293bc 4ee3d9 22a6a6 0c6771 083558 88ffdc",
    "060e3f 192568 2544b3 558de3 95edfb 39a3c8 186a9d 0a3251 f4a6ff",
    "020c30 081e63 1b3da1 117dd4 57eed5 199fb8 3042ad 211964 fff1b3",
    "110b39 28175c 502694 8d55db d081e7 7030aa 372787 131646 82c0ff",
    "110b34 36135f 602488 b73bba fa6fa7 7f4ebb 4a3aa3 252064 71d4ff",
    "0f062c 21084c 3a1281 8125c4 f374ea 7555eb 3046ab 141451 62dfff",
    "270c36 621852 b12c72 f45180 eda55b 994981 4f3482 30184d ffda88",
    "0d1142 292772 6d41b0 df558f f79d56 d95849 892057 451551 66fafc",
    "170935 410c48 9e1657 eb355d ffc454 a84390 47289a 19136a ffe998"
  ];
  const fold = n => abs(n - floor(n) - .5) * 2;
  // Coordinates are periodic for scrolling fields, centered for radial ones.
  function pattern(id,x,y) {
    const a=tau*x, b=tau*y;
    switch (id) {
      case 0: return .44*sin(2*a+sin(b*2))+.36*cos(3*b+sin(2*a))+.13*cos(4*a-b);
      case 1: return 1.75*hypot(fold(x*3),fold(y*3))+.18*sin(2*b);
      case 3: return 4*x+1.33*fold(3*y)+.18*sin(a*3-b*3);
      case 4: return 1.7*max(fold(x*3),fold(y*4))+.25*fold(6*(x+y));
      case 6: return 1.25*fold((x+y)*3)+.78*fold((x-y)*3);
      case 7: return .5*sin(a*3)*cos(b*4)+.28*cos(2*b+a)+y*3;
      case 9: return 4*y+.52*sin(a*2+sin(b*2))+.29*sin(a+b*3);
      case 10:return .67*cos(2*a)+.43*cos(2*b)+.29*sin(2*a-3*b);
      case 12:return 2*x-3*y+.49*cos(a-b*2)+.22*sin(2*a+2*b);
      case 13:return .5*cos(a*3+b*2)+.73*sin(a*2-b*2)+.16*sin(5*a);
      case 15:return .78*sin(a*2+cos(b*3))+.48*sin(a*2-b*3)+.18*cos(4*b);
      case 16:return 3*x+3*y+1.08*fold(x*2-y*2)+.16*sin(a*4);
    }
    const u=x-.5,v=y-.5,r=hypot(u,v),angle=atan2(v,u);
    switch(id) {
      case 2: return 5*r+.45*sin(5*angle-11*r)+.22*cos(4*angle+16*r);
      case 5: return 7*max(abs(u),abs(v))+.39*cos(8*angle)+.12*sin(r*50);
      case 8: return 4*(abs(u)+abs(v))+.55*fold(4*angle/tau+2*r);
      case 11:return 6*r+.31*sin(3*angle+r*19)+.21*sin(6*angle-12*r);
      case 14:return 2.85*Math.log(.08+r)+angle*4/tau+.18*cos(6*angle);
      case 17:return 5.4*r+.51*sin(6*angle+9*r)+.24*cos(12*angle-6*r);
    }
  }
  // The palette is quantized to 16 tones and 16 levels of overprint.
  // A lookup per pixel avoids trigonometry and allocations in the inner loop.
  function makePalette(colors) {
    const table = new Uint8ClampedArray(16*16*4);
    const channels = colors.map(c=>[0,2,4].map(i=>parseInt(c.slice(i,i+2),16)));
    for(let i=0;i<16;i++) for(let j=0;j<16;j++) {
      const f=(i%2)/2, k=i>>1;
      const blend=.47*(j/15)**3;
      const p=(i*16+j)*4;
      for(let c=0;c<3;c++) {
        const shade=(1-f)*channels[k][c]+f*channels[(k+1)%8][c];
        table[p+c]=shade+blend*channels[8][c]*(1-shade/255);
      }
      table[p+3]=255;
    }
    return new Uint32Array(table.buffer);
  }

  function raster(id,colors) {
    const boss=id%3===2;
    const map = new Uint8Array(256*256);
    const layer = new Uint8Array(map.length);
    for(let y=0;y<256;y++) for(let x=0;x<256;x++) {
      const i=y*256+x, u=x/256,v=y/256;
      map[i]=floor(256*pattern(id,u,v));
      // The second field is seamless in both directions, including on Boss stages.
      const a=tau*u,b=tau*v;
      let ink;
      switch(floor(id/3)) {
        case 0: ink=cos(a*4)*cos(b*4);break;
        case 1: ink=max(fold(5*u),fold(5*v))*2-1;break;
        case 2: ink=1-abs(fold(4*u)+fold(4*v)-1)*2;break;
        case 3: ink=sin(4*b+2.4*cos(2*a)+.7*sin(4*a));break;
        case 4: ink=cos(4*a-2*b)*sin(3*b+a);break;
        case 5: ink=.5*cos(3*a+2*b)+.5*sin(4*b-2*a);break;
      }
      layer[i]=floor(127+ink*127);
    }
    const palette=makePalette(colors);
    const texture = document.createElement("canvas");
    const ctx=texture.getContext("2d",{alpha:false});
    let image,pixels;
    function resize(w,h) {
      texture.width=192;
      texture.height=min(320,max(90,Math.round(192*h/w)));
      image=ctx.createImageData(texture.width,texture.height);
      pixels=new Uint32Array(image.data.buffer);
    }
    function render(t,phase,kick) {
      const {width,height}=image;
      const move=phase*(id%2?-1:1);
      const shift=floor(move*41);
      const shift2=floor(-move*22);
      const strength=(boss?13:7)+kick*8;
      const zoom = boss ? (183+9*sin(t*.89)+kick*8)/max(width,height) : (id%3?1.27:1.04);
      const drift=boss ? 128+8*cos(t*.61):t*(id%2?-7:6);
      const rise=boss ? 128+6*sin(t*.79):t*(id%3?8:-5);
      const pitch=[.055,.079,.097,.042,.061,.069][floor(id/3)];
      const interlace=[4,7,8,13,16,17].includes(id);
      let out=0;
      for(let y=0;y<height;y++) {
        const v=(y-height*.5)*zoom;
        const wave=sin(v*pitch+t*1.76), wave2=sin(v*pitch*.63-t*1.27);
        const offset=strength*(wave+.43*wave2);
        const slit=interlace ? (y%2?1:-1)*wave2*(boss?1.48:.92):0;
        const row=(floor(v+rise+strength*.57*sin(v*pitch*.75-t*1.2))&255)<<8;
        const under=(floor(y-t*9+6*wave)&255)<<8;
        let x1=drift+offset+slit-.5*width*zoom;
        const x2=floor(-t*8-strength*wave2-slit);
        for(let x=0;x<width;x++,x1+=zoom) {
          const main=map[row+(floor(x1)&255)];
          const cross=layer[under+((x+x2)&255)];
          const secondary=255-abs(((cross+shift2)&255)*2-255);
          const tint=boss ? (secondary>>4) : ((secondary>>5) + (id%3===1?1:0));
          pixels[out++]=palette[(((main+shift)&255)>>4)*16+tint];
        }
      }
      ctx.putImageData(image,0,0);
      return texture;
    }
    return {resize,render};
  }

  function create(area,s,reduced) {
    const district=(s.stage.ante-1)%6+1, boss=!!s.stage.hasBossBlind;
    const id=(district-1)*3+(boss?2:s.stage.shopSize==="medium"?1:0);
    const colors=inks[id].split(" ");
    const key="#"+colors[4], gem="#"+colors[8];
    area.dataset.district=district;
    area.dataset.pattern=id;
    area.classList.toggle("is-boss",boss);
    area.classList.toggle("reduced-fx",reduced);
    area.style.setProperty("--gem",gem);
    area.style.setProperty("--depth","#"+colors[1]);
    area.style.setProperty("--rim",key+"a8");
    area.style.setProperty("--haze",key+(boss?"40":"17"));
    const canvas=document.createElement("canvas");
    canvas.className="shift-floor";
    canvas.setAttribute("aria-hidden","true");
    area.prepend(canvas);
    const g=canvas.getContext("2d");
    const field=g && raster(id,colors);
    const board=area.querySelector(".zones-board");
    const slots=[...board.querySelectorAll(".work-slot")];
    let w,h,cx,cy,points,shade;
    let time=0,phase=0,paintIn=0,dirty=true,closingAt=null;
    let lamp=s.route.light?Tour.lit(s):-1, train=false, surge=0, finale=false;
    let waveAt=-2, waveColor=gold, beat=0, kick=0;
    const pulses=Array(9).fill(-2), colorsAt=Array(9);
    const relays=[-2,-2,-2], encores=[-2,-2,-2];
    const glows = new Map();
    // A sprite is shared by all lights of its color, including the particle trails.
    function glow(x,y,r,color,a=1,ry=r) {
      if (a<=0 || r<=0 || ry<=0) return;
      if (!glows.has(color)) {
        const light = document.createElement("canvas");
        light.width = light.height = 96;
        const c = light.getContext("2d");
        const shine = c.createRadialGradient(48,48,0,48,48,48);
        shine.addColorStop(0,color);
        shine.addColorStop(.24,color+"86");
        shine.addColorStop(.56,color+"32");
        shine.addColorStop(1,color+"00");
        c.fillStyle=shine;
        c.fillRect(0,0,96,96);
        glows.set(color,light);
      }
      g.globalAlpha = min(1,a);
      g.drawImage(glows.get(color),x-r,y-ry,2*r,2*ry);
    }
    function stroke(color,a,width=1) {
      g.strokeStyle=color;
      g.lineWidth=width;
      g.globalAlpha=min(1,max(0,a));
      g.stroke();
    }
    function fill(color,a=1) {
      g.globalAlpha=min(1,max(0,a));
      g.fillStyle=color;
      g.fill();
    }
    function line(x,y,xx,yy,color,a=1,width=1) {
      g.beginPath(); g.moveTo(x,y); g.lineTo(xx,yy); stroke(color,a,width);
    }
    function oval(x,y,rx,ry,color,a=1,width=0) {
      g.beginPath(); g.ellipse(x,y,rx,ry,0,0,tau);
      if (width) stroke(color,a,width); else fill(color,a);
    }
    function star(x,y,r,color,a=1) {
      if (r<=0) return;
      glow(x,y,r*2.5,color,a*.8);
      g.beginPath();
      for (let i=0;i<8;i++) {
        const d = r * (i%2 ? .23 : 1);
        g.lineTo(x+cos(i*tau/8)*d,y+sin(i*tau/8)*d);
      }
      fill(white,a);
    }
    function bolt(x,y,xx,yy,t,color,power) {
      g.beginPath();
      g.moveTo(x,y);
      const count = Math.ceil(Math.hypot(xx-x,yy-y)/9);
      for(let i=1;i<=count;i++) {
        const f=i/count, j=i===count?0:sin(i*39+Math.floor(t*8)*3)*5;
        g.lineTo(x+f*(xx-x)+(yy===y?0:j),y+f*(yy-y)+(xx===x?0:j));
      }
      stroke(color,power*.2,8); stroke(color,power*.61,3); stroke(white,power,1);
    }

    function measure() {
      if (!g || !area.isConnected) return;
      const frame = canvas.getBoundingClientRect();
      if (!frame.width || !frame.height) return;
      w=frame.width; h=frame.height; cx=w/2; cy=h/2;
      const scale = min(2,window.devicePixelRatio || 1,Math.sqrt(950000/(w*h)));
      canvas.width=Math.round(w*scale);
      canvas.height=Math.round(h*scale);
      g.setTransform(scale,0,0,scale,0,0);
      points = slots.map(slot=>{
        const r=slot.getBoundingClientRect();
        return {x:r.left-frame.left+r.width/2,y:r.top-frame.top+r.height/2,
          rx:r.width/2,ry:r.height/2,locked:slot.classList.contains("locked")};
      });
      field.resize(w,h);
      shade=g.createLinearGradient(0,0,w,0);
      for (const [stop,color] of [[0,"#08061866"],[.14,"#0a082016"],[.5,"#0c06162e"],[.86,"#0a082016"],[1,"#08061866"]]) {
        shade.addColorStop(stop,color);
      }
      paint();
    }

    function strike(color) {
      if(reduced) return;
      waveAt=time;
      waveColor=color;
      beat=1;
    }
    function encore(col) {
      SFX.cue("encore",col);
      encores[col]=time;
      strike(ice);
    }
    function react(events) {
      for(const event of events) {
        if(event.type==="milestone" || event.type==="jackpot") strike(gold);
        const row=rows.indexOf(event.zone);
        if(row<0 || event.col==null) continue;
        const i=3*row+event.col;
        if(event.extra?.relay) {
          relays[event.col]=time;
          SFX.cue("relay",event.col);
          beat=max(beat,.42);
        }
        if(time-pulses[i]>.19) {
          pulses[i]=time;
          colorsAt[i]=event.type==="crit" || event.type==="coin" ? gold : zoneColors[row];
        }
      }
    }
    function sync() {
      const nextLamp=s.route.light ? Tour.lit(s):-1;
      const inbound=s.route.train && Tour.arriving(s);
      if(nextLamp!==lamp) {
        lamp=nextLamp;
        SFX.cue("light",lamp);
        dirty=true;
      }
      if(train!==inbound) {
        train=inbound;
        if(train) {
          SFX.cue("train");
          strike(gem);
        }
        dirty=true;
      }
      const tier=s.route.combo ? min(10,floor(s.comboCount/25)):0;
      if(tier>surge) {
        surge=tier;
        SFX.cue("surge");
        strike(gem);
      }
      if(boss && !finale && (s.score>=s.targetScore*.8 || s.timeRemaining<=s.durationLimit*.2)) {
        finale=true;
        SFX.cue("finale");
        strike(gold);
      }
      if(s.finished) {
        closingAt=time;
        dirty=true;
        if(s.won) strike(gold);
      }
    }

    function lanes(t) {
      if(lamp>=0) {
        const {x,y,rx,ry}=points[lamp], width=rx+12;
        // Reflect the current spotlight, without ever moving the card hit boxes.
        const cone=g.createLinearGradient(x,0,x,y+ry+18);
        cone.addColorStop(0,"#fffbaaef");
        cone.addColorStop(.66,"#ffe4436c");
        cone.addColorStop(1,"#ffb33000");
        g.beginPath();
        g.moveTo(x-9,0);g.lineTo(x+9,0);g.lineTo(x+width,y+ry+18);g.lineTo(x-width,y+ry+18);
        fill(cone);
        glow(x,3,52,gold,.86);
        star(x,min(15,y*.22),6+sin(4*t),gold);
        for(const d of [-1,1]) line(x+d*10,0,x+d*width,y+ry,gold,.72,1.5);
      }
      if(train) {
        // The two moving tracks are present only during the actual ×3 window.
        for(const dir of [-1,1]) {
          const y=dir>0?h-6:6;
          line(0,y,w,y,ice,.29,8);
          for(let x=(t*118)%30-30;x<w;x+=30) {
            line(x,y,x+17,y,white,.97,3);
            glow(x+12,y,14,ice,.78);
          }
        }
      }
      if(reduced) return;
      for(let col=0;col<3;col++) {
        const elapsed=time-encores[col], relay=time-relays[col];
        if(elapsed>=.8 && relay>=.44) continue;
        const {x,rx,y}=points[col], rear=points[col+6];
        const special=elapsed<.8;
        const f=special ? elapsed/.8 : relay/.44;
        const power=1-f*f, color=special?ice:"#4affce";
        const to=rear.y+rear.ry-(rear.y+rear.ry-y+points[col].ry)*min(1,f*2);
        glow(x,to,rx*2,color,power,57);
        for(const d of [-1,1]) {
          const edge=x+d*(rx+5);
          if(special) bolt(edge,rear.y+rear.ry,edge,to,t,color,power);
          else line(edge,rear.y,edge,to,color,power,2);
          star(edge,to,7,color,power);
        }
      }
    }

    function bursts() {
      for(let i=0;i<9;i++) {
        const f=(time-pulses[i])/.43;
        if(f>=1 || points[i].locked) continue;
        const {x,y,rx,ry}=points[i];
        const color=colorsAt[i];
        const r=5+f*13;
        oval(x,y,rx+r,ry+r*.72,color,.84*(1-f),2.4-f);
        for(const dir of [-1,1]) {
          const dx=x+dir*(rx+5+f*6), dy=y-ry*f*.87;
          glow(dx,dy,19,color,(1-f)*.86);
          star(dx,dy,5*(1-f),color);
        }
      }
      const f=(time-waveAt)/.81;
      if(f<1) {
        const r=(.08+f*.72)*Math.hypot(w,h);
        oval(cx,cy,r,r,waveColor,.68*(1-f),3);
        oval(cx,cy,r*.9,r*.9,waveColor,.35*(1-f),1.4);
        for(let i=0;i<18;i++) {
          const a=tau*i/18, dist=r*(i%2?1:.85);
          star(cx+cos(a)*dist,cy+sin(a)*dist,6,waveColor,1-f);
        }
      }
    }

    function paint() {
      if(!g || !points) return;
      const t=reduced?0:time;
      g.imageSmoothingEnabled=false;
      g.globalAlpha=1;
      g.drawImage(field.render(t,reduced?0:phase,reduced?0:kick),0,0,w,h);
      g.fillStyle=shade; g.fillRect(0,0,w,h);
      for (const p of points) glow(p.x,p.y,p.rx*1.95,"#08041c",.86,p.ry*1.8);
      lanes(t);
      if(!reduced) bursts();
      if(closingAt!==null && !s.won) {
        g.globalAlpha=reduced ? .45 : min(.82,(time-closingAt)*2);
        g.fillStyle="#09051a";g.fillRect(0,0,w,h);
      }
      dirty=false;
    }

    function draw(dt) {
      time+=dt;
      if(closingAt===null) sync();
      if(!reduced) {
        phase+=dt*(1+surge*.022+(finale ? .36 : 0)+beat*1.15);
        kick+=(beat-kick)*min(1,dt*13);
        beat=max(0,beat-dt*1.45);
        paintIn-=dt;
        if(paintIn<=0) {
          paintIn=max(0,paintIn+1/30);
          dirty=true;
        }
      }
      if(dirty) paint();
    }

    const resize=window.ResizeObserver && new ResizeObserver(measure);
    if(resize) {
      resize.observe(area);
      resize.observe(board);
    } else window.addEventListener("resize",measure);
    measure();
    return {draw,react,encore,reduced,destroy() {
      resize?.disconnect();
      window.removeEventListener("resize",measure);
      glows.clear();
      canvas.remove();
    }};
  }

  window.ShiftFloor={create};
})();
