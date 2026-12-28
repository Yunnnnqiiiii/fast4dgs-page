'use strict';

(() => {
  const panel = document.querySelector('#speed');
  const find = s => panel.querySelector(s);
  const video = find('#race-clip');
  const play = find('#race-play');
  const slider = find('#race-range');
  const svg = find('#speed-curve');
  const label = find('#race-value');
  const views = panel.querySelectorAll('a[data-mode="compare"]');
  const readings = Array.from(panel.querySelectorAll('.readouts dl'), el => el.querySelectorAll('dd'));
  const tags = panel.querySelectorAll('.race-badges small');
  const modal = document.querySelector('.modal');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const steps = comparisonIterations;
  const last = steps.length - 1;
  const posterFrame = 55;
  const fps = 30;
  const format = new Intl.NumberFormat('en-US');
  // Table 1 reports speedups for each dataset, independently of the video counters.
  const factors = {SelfCap:'5.61', 'Meeting Room':'5.87', Neural3DV:'6.25'};
  const captions = {corgi:'Corgi',flowers:'Flowers','flame-steak':'Steak',vr:'VR',bike:'Bicycle',spinach:'Spinach',discussion:'Discussion'};
  let index = 0, frame = posterFrame, tracks, points, cursor, clip;
  let running = !motion.matches && !navigator.connection?.saveData;
  let visible = false, followDemo = true, advance, raf, mediaFrame;
  const buttons = scenes.map((scene, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.title = scene.title + ' · ' + scene.dataset;
    button.setAttribute('aria-label',button.title);
    button.innerHTML = '<img width="38" height="28" alt="" src="assets/scenes/' + scene.id + '/poster.webp"><span>' + captions[scene.id] + '</span>';
    button.onclick = () => {
      followDemo = false;
      choose(i, frame === last ? posterFrame : frame);
    };
    find('.examples').append(button);
    return button;
  });

  const x = i => 26 + 355*steps[i]/30000;
  function drawChart(scene) {
    const ticks = scene.id==='corgi' ? [12,15,18,21,24,27,30] :
      scene.id==='bike' ? [12,15,18,21,24,27] : [10,15,20,25,30,35];
    const y = v => 147 - (v/100-ticks[0])*137/(ticks.at(-1)-ticks[0]);
    const grid = ticks.map(t => {
      const pos=y(t*100);
      return '<path d="M26 '+pos+'H381"/><text x="19" y="'+(pos+4)+'" text-anchor="end">'+t+'</text>';
    });
    for(let k=0;k<=6;k++) {
      const pos=26 + 355*k/6;
      grid.push('<path d="M'+pos+' 10V147" stroke-dasharray="3 4"/><text x="'+pos+'" y="165" text-anchor="middle">'+(k?k*5+'k':'0')+'</text>');
    }
    const paths = tracks.map((track,i) => {
      const d = track.map((r,j)=>x(j).toFixed(2)+','+y(r[2]).toFixed(2)).join(' ');
      return '<g class="series method-'+i+'"><polyline points="'+d+'" opacity=".4"/><polyline points="'+d+'" clip-path="url(#played)"/><circle r="4.5"/></g>';
    });
    svg.setAttribute('aria-label',scene.title + '. Moving-average PSNR for Fast4DGS, SharpTimeGS and FastGS-D3DGS versus training iterations, up to 30,000.');
    svg.innerHTML = '<defs><clipPath id="played"><rect x="0" y="0" width="0" height="150"/></clipPath></defs>' +
      '<g class="axis-labels">'+grid.join('')+'<text text-anchor="end" x="373" y="136">Iteration →</text></g>' +
      '<line id="curve-position" y1="9" y2="147" stroke="#75839a" stroke-dasharray="4 3"/>' + paths.reverse().join('');
    clip = find('#played rect');
    cursor = find('#curve-position');
    points = tracks.map((track,i)=>({dot:find('.series.method-'+i+' circle'), y:track.map(v=>y(v[2]).toFixed(2))}));
  }

  function update(n) {
    frame = Math.max(0,Math.min(last,n));
    const iteration = steps[frame];
    slider.value = frame;
    slider.setAttribute('aria-valuetext',format.format(iteration)+' iterations');
    label.textContent = format.format(iteration);
    clip.setAttribute('width',x(frame));
    cursor.setAttribute('transform','translate('+x(frame)+' 0)');
    tracks.forEach((track,i)=>{
      const j = Math.min(frame,track.length-1);
      const [time,psnr] = track[j];
      const values = readings[i];
      values[0].textContent = String(steps[j]).padStart(6,'0');
      values[1].textContent = (time/100).toFixed(2)+' s';
      values[2].textContent = (psnr/10000).toFixed(4)+' dB';
      points[i].dot.setAttribute('cx',x(j));
      points[i].dot.setAttribute('cy',points[i].y[j]);
      // The preview switches to the final novel view after 12 frames of the last training sample.
      const state = frame>=track.length ? (i===0 && frame>=track.length+12?'Final view':'Last frame') : '';
      if (tags[i].textContent!==state) {
        tags[i].textContent = state;
        tags[i].hidden = !state;
        readings[i][0].closest('dl').title = state ? 'Last recorded training values' : '';
      }
    });
    // The original PSNR video spans 1,499 intervals, including a frame at 0.
    const seconds = Math.min(49.99,iteration*1499/900000+1/60);
    for(const link of views) {
      link.dataset.time = seconds.toFixed(4);
      link.href = viewerURL(scenes[index].id,'compare',seconds);
    }
  }

  function seek() {
    if (video.readyState>=1) video.currentTime=(frame+.5)/fps;
  }
  function load() {
    if (video.hasAttribute('src')) return;
    video.muted = true;
    video.preload = 'auto';
    video.src = 'assets/compare/'+scenes[index].id+'.mp4';
  }
  function choose(i, start) {
    clearTimeout(advance);
    video.pause();
    video.removeAttribute('src');
    index = i;
    const scene = scenes[index];
    video.poster = 'assets/compare/'+scene.id+'.webp';
    video.load();
    tracks = comparisonTracks[scene.id];
    find('#race-dataset').textContent = scene.dataset;
    find('#race-factor').textContent = factors[scene.dataset]+'×';
    find('#example-status').textContent = scene.title+' · '+scene.dataset;
    buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===index)));
    for(const link of views) {
      link.dataset.view=scene.id;
      link.setAttribute('aria-label','Open the full synchronized '+scene.title+' comparison');
    }
    drawChart(scene);
    update(start);
    play.hidden=slider.hidden=false;
    if (start!==posterFrame) load();
    sync();
  }
  function shouldPlay() {
    return running && visible && !modal.open && !document.hidden;
  }
  function next() {
    clearTimeout(advance);
    update(last);
    if (shouldPlay()) advance=setTimeout(()=>{
      if(!shouldPlay()) return;
      if (followDemo) choose((index+1)%scenes.length,0);
      else {update(0); seek(); sync();}
    },1800);
  }
  function sync() {
    clearTimeout(advance);
    if (shouldPlay()) {
      load();
      if (video.ended) next();
      else video.play().catch(e=>{
        if(e.name==='NotAllowedError') {running=false;sync();}
      });
    } else video.pause();
    play.innerHTML = icon(running?'pause':'play');
    play.title = running?'Pause comparison':'Play comparison';
    play.setAttribute('aria-label',play.title);
  }
  function watch() {
    cancelAnimationFrame(raf);
    if (mediaFrame!==undefined) video.cancelVideoFrameCallback(mediaFrame);
    if (video.paused) return;
    const tick = (_,meta) => {
      if (video.paused) return;
      if (!video.seeking && video.readyState>=2) {
        const f = meta ? Math.round(meta.mediaTime*fps) : Math.floor(video.currentTime*fps);
        if (frame!==f) update(f);
      }
      watch();
    };
    if (video.requestVideoFrameCallback) mediaFrame=video.requestVideoFrameCallback(tick);
    else raf=requestAnimationFrame(tick);
  }
  function scrub(n) {
    if (running) {running=false;sync();}
    update(n);
    load();
    seek();
  }
  function scrubChart(e) {
    const r = svg.getBoundingClientRect();
    const iteration = ((e.clientX-r.left)/r.width*400 - 26)/355*30000;
    let i = steps.findIndex(v=>v>=iteration);
    if (i<0) i=last;
    else if (i && (iteration-steps[i-1])<(steps[i]-iteration)) i--;
    scrub(i);
  }
  svg.onpointerdown = e=>{
    if (!e.isPrimary || e.button!==0) return;
    svg.setPointerCapture(e.pointerId);
    scrubChart(e);
  };
  svg.onpointermove = e=>{if(svg.hasPointerCapture(e.pointerId)) scrubChart(e);};
  video.addEventListener('loadedmetadata',seek);
  video.addEventListener('playing',watch);
  video.addEventListener('ended',next);
  video.addEventListener('error',()=>{
    running=false;
    play.hidden=slider.hidden=true;
    update(posterFrame);
  });
  play.onclick = ()=>{
    if(!running && frame===last) {update(0);seek();}
    running=!running;
    sync();
  };
  slider.max=last;
  slider.oninput = ()=>scrub(slider.valueAsNumber);
  choose(index,posterFrame);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(video);
  new MutationObserver(sync).observe(modal,{attributes:true,attributeFilter:['open']});
  document.addEventListener('visibilitychange',sync);
  motion.addEventListener('change',e=>{if (e.matches) {running=false;sync();}});
})();
