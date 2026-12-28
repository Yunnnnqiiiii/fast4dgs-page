/* Two ribbons of elliptical splats. Their centers follow a twisted strip in 3D.
   Static after drawing so the video previews have the frame budget to themselves. */
(() => {
  const canvas = document.querySelector('.splat');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const pi = Math.PI;
  let seed;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const jitter = () => random()+random()+random()-1.5;
  const palettes = [
    ['#1244e4','#4263ff','#843dff','#3677ff','#03bbfb','#35dcd9'],
    ['#1d88ff','#4952fb','#7132e9','#9c51ff','#eb68ae','#ff885f']
  ];
  function paint() {
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const pixelRatio = Math.min(2,window.devicePixelRatio||1);
    canvas.width = width*pixelRatio;
    canvas.height = height*pixelRatio;
    ctx.scale(pixelRatio,pixelRatio);
    const compact = width <= 960;
    const h = compact ? Math.min(height*.52,225) : height;
    const w = compact ? width*.235 : Math.min(540,width*.27);
    seed = 76150;
    for (let side=0;side<2;side++) {
      ctx.save();
      if (side) {ctx.translate(width,0);ctx.scale(-1,1);}
      const palette = palettes[side];
      const count = Math.floor(9400*Math.min(1.25,w/365));
      const bounds = canvas.getBoundingClientRect();
      const blocks = [...document.querySelectorAll('.authors li,.affiliations li,.title')].map(label=>{
        const rect=label.getBoundingClientRect();
        if(label.classList.contains('title')) {
          const range=document.createRange();
          range.selectNodeContents(label);
          return range.getBoundingClientRect();
        }
        return rect;
      }).map(rect=>({
        top:rect.top-bounds.top, bottom:rect.bottom-bounds.top,
        margin:side?bounds.right-rect.right:rect.left-bounds.left
      })).filter(b=>b.margin<w+64);
      for(let i=0;i<count;i++) {
        const t = random()*1.35-.25;
        const u = random()*2-1;
        const phi = 6.7*t + (side ? .42 : 1.64);
        const spread = (1-Math.max(0,t)*.70);
        const layer = random();
        const drift = .045 + .26*Math.pow(layer,5);
        const offset = .19*spread;
        const depth = Math.sin(phi)*u;
        const x = w*(t + (jitter()*drift + .045*depth)*spread);
        const flow = side ? .51+.125*Math.sin(t*5.3+.68)-.27*t : .61-.22*Math.sin(5*t+.12)-.21*t;
        const y = h*(flow + offset*u*Math.cos(phi)+jitter()*drift*spread);
        if (x< -12 || x>w || y<0 || y>h) continue;
        const thin = Math.max(0,Math.min(1,(1-x/w)*1.75));
        const taper = Math.max(0,1-Math.abs(y/h-.48)*1.95);
        const safe = compact ? Math.max(0,1-Math.abs(y/h-.39)*1.6) : 1;
        // Fade behind the two lines of affiliations on narrower laptop screens.
        let clear=1;
        for (const b of blocks) {
          const dx=Math.max(0,b.margin-x),dy=Math.max(0,b.top-y,y-b.bottom);
          clear=Math.min(clear,Math.max(0,(Math.sqrt(dx*dx+dy*dy)-9)/55));
        }
        const intensity = thin**1.9*taper**.85*safe*clear;
        if(intensity<.035 || random() > .24+.9*intensity) continue;
        const size = (.45+Math.pow(random(),3)*3.6)*(1+depth*.36)*Math.min(1,Math.max(.56,w/275));
        const rx = Math.max(.32,size*(1+1.9*Math.pow(layer,4)));
        const ry = Math.max(.32,size*(.28+random()*.52));
        const tilt = side ? Math.cos(t*5+.65)*.94-.43 : -Math.cos(t*5+.12)*.87-.13;
        const color = .46+.28*u+.24*depth+jitter()*.14+.16*Math.sin(t*6);
        ctx.fillStyle = palette[Math.min(5,Math.max(0,Math.floor(color*6)))];
        ctx.globalAlpha = Math.min(1,(.26+random()*.66)*intensity*(.84+.16*depth));
        ctx.beginPath();
        ctx.ellipse(x,y,rx,ry,tilt+jitter()*.48,0,2*pi);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  let timer;
  paint();
  window.addEventListener('resize',()=>{
    clearTimeout(timer);
    timer=setTimeout(paint,140);
  });
})();
