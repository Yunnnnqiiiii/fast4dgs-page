'use strict';

// The original chart samples span 0 to 30,000 (or 6,000 for Adam/Newton).
// Match the nearest rendered iteration instead of assuming each file has the
// same number of optimization steps per second.
function timing(track,optimizerStudy) {
  if (track==='psnr') return {rate:1, offset:0};
  return optimizerStudy ? {rate:180/149,offset:0.067} : {rate:1500/1499,offset:1/30};
}
function clipTime(id,track,seconds) {
  const {rate,offset}=timing(track,id==='optimizer');
  return Math.max(0, seconds*rate-offset);
}
function timelineTime(id,track,seconds) {
  const {rate,offset}=timing(track,id==='optimizer');
  return (seconds+offset)/rate;
}

// Results, the dialog and the standalone viewer use the same tracks and clock.
function mountViewer(host, initialID, initialMode, initialTime, onClose) {
  const inline = host.hasAttribute('data-inline');
  const standalone = !inline && !onClose;
  let id, scene, figure, mode, clock, dispose, pause;
  const find = selector => host.querySelector(selector);
  const btn = (action, glyph, label, extra='') => `<button type="button" class="v-btn ${extra}" data-action="${action}" title="${label}" aria-label="${label}">${icon(glyph)}</button>`;
  const tab = (key,label) => `<button type="button" data-action="${key}" aria-pressed="${mode===key}">${label}</button>`;
  const download = (file,name) => location.protocol==='file:'
    ? `<a class="v-btn" data-original href="${file}" target="_blank" rel="noopener" title="Open original file · Save As…" aria-label="Open original file ${name}">${icon('file')}</a>`
    : `<a class="v-btn" download="${name}" href="${file}" title="Download ${name}" aria-label="Download ${name}">${icon('download')}</a>`;
  const detached = (key,track,label) => `<a class="v-btn" data-detach="${track||'default'}" href="${viewerURL(key,track)}" target="_blank" rel="noopener" title="Open ${label} in a separate window" aria-label="Open ${label} in a separate window">${icon('arrow')}</a>`;

  function clear() {
    dispose?.();
    dispose = null;
    host.querySelectorAll('video').forEach(v => {
      v.pause();
      v.removeAttribute('src');
      v.load();
    });
    host.replaceChildren();
  }
  function navigate(item, requested, seconds=0) {
    clear();
    id = item;
    figure = figures.find(f=>f.id===item);
    scene = chapters.find(s=>s.id===item);
    if (!figure && !scene) id = 'demo';
    const tracks = trackList(id);
    const canRender = scene && scene!==optimizer;
    mode = scene && (tracks.includes(requested) || requested==='compare' || (canRender && requested==='excerpt')) ? requested : canRender ? 'render' : scene ? 'compare' : '';
    const group = mode==='compare';
    const focus = tracks.includes(mode);
    const title = figure?.title || scene?.title || 'Full demo';
    const context = figure?.label || scene?.dataset || 'Fast4DGS';
    const source = figure ? 'assets/'+figure.file : id==='demo' ? 'assets/demo.mp4' : group ? '' : mediaURL(id,mode);
    const file = figure?.file || (id==='demo'?'fast4dgs-demo.mp4':id+'-'+mode+'.mp4');
    const name = title+(focus?' · '+trackNames[mode]:'');
    if (standalone) {
      document.title = name+' · Fast4DGS';
      try {history.replaceState(null,'',viewerURL(id,mode,seconds));} catch { /* File previews may restrict History API. */ }
    } else if (!inline) host.closest('dialog').setAttribute('aria-label',name);
    clock = () => 0;
    const expand = key => `data-view="${id}" data-mode="${key}" href="${viewerURL(id,key,seconds)}"`;
    host.dataset.kind = figure?'figure':group?'grid':id==='demo'?'demo':'clip';
    host.innerHTML = `
      <div class="v-header">
        <div class="v-title"><small>${context}</small>${inline?`<h3>${name}</h3>`:`<h2>${name}</h2>`}</div>
        ${scene && (canRender || focus) ? `<div class="v-tabs">${canRender?tab('excerpt','Demo clip'):''}${tab('compare',focus?'All methods':'Compare methods')}${canRender?tab('render','Novel view'):''}</div>`:''}
        <div class="v-actions">
          ${source?download(source,file):''}
          ${standalone?`<a href="index.html#${figure || scene===optimizer ? 'results' : 'speed'}" class="v-btn" title="Project page" aria-label="Go to project page">${icon('left')}</a>`:
          detached(id,mode,'viewer') + (inline ?
            `<a class="v-btn" ${expand('compare')} title="Enlarge comparison" aria-label="Enlarge comparison">${icon('expand')}</a>` :
            btn('close','close','Close viewer','close-viewer'))}
        </div>
      </div>
      <div class="v-content"></div>
      ${canRender ? `<div class="v-footer">
        ${btn('prev','left','Previous scene')}
        <div class="filmstrip">
          ${scenes.map(s=>`<button title="${s.title}" aria-label="${s.title}" type="button" data-scene="${s.id}" aria-pressed="${id===s.id}"><img src="assets/scenes/${s.id}/poster.webp" width="88" height="50" alt=""></button>`).join('')}
        </div>
        ${btn('next','right','Next scene')}
        <button type="button" class="v-link" data-action="chapter">${icon('play')}Full demo</button>
      </div>`:''}`;
    const stage = find('.v-content');
    if (figure) showFigure(stage,figure);
    else if (group) {
      stage.innerHTML = `<div class="sync-grid">
        ${tracks.map(key=>`<section class="track" data-track="${key}">
          <div class="track-header"><h3>${trackNames[key]}</h3><span class="end-tag" hidden>Last frame</span>
            ${detached(id,key,trackNames[key])}
          </div>
          <${inline ? 'a '+expand(key) : `button type="button" data-focus="${key}"`} class="track-frame" aria-label="Enlarge ${trackNames[key]}">
            <video playsinline muted preload="auto" aria-hidden="true" src="${mediaURL(id,key)}"></video>
            <span class="track-expand">${icon('expand')}</span>
          </${inline ? 'a' : 'button'}>
        </section>`).join('')}
        </div>
        <div class="sync-bar">
          ${btn('play','play','Play all methods')}
          <span class="v-time elapsed">0:00</span>
          <input type="range" step=".01" min="0" value="0" max="50" aria-label="Synchronized video position">
          <span class="v-time total">0:50</span>
          <select aria-label="Playback speed"><option value=".5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option><option value="4">4×</option></select>
        </div>
        <p class="sync-note" role="status">${scene===optimizer ? "The curve spans 6,000 iterations. Both renderings stop at 5,000." : "Matched by iteration. Shorter clips hold their last frame."}</p>`;
      const sync = syncPlayers(stage,seconds);
      clock = sync.time;
      pause = sync.pause;
      dispose = sync.destroy;
    } else {
      stage.innerHTML = `
        <div class="single-stage">
          <video controls playsinline muted preload="metadata" ${mode==='render'||mode==='excerpt'?`loop poster="assets/scenes/${id}/${mode==='render'?'poster':'excerpt'}.webp"`:''} aria-label="${mode==='render'?scene.description:name}" src="${source}"></video>
          <p class="v-error" hidden>Video unavailable. <a href="${source}" target="_blank" rel="noopener">Open the MP4</a></p>
        </div>
        ${id==='demo'?`<div class="chapters" role="group" aria-label="Video chapters">${chapters.map((c,i)=>`<button type="button" data-chapter="${i}"><span>${clockText(Math.round(c.at))}</span>${c.title}</button>`).join('')}</div>`:''}`;
      const video = find('video');
      video.muted = true;
      const play = () => video.play().catch(()=>{ /* Native controls are available. */ });
      if (seconds>0) video.addEventListener('loadedmetadata', () => {
        video.currentTime = Math.min(seconds, Math.max(0,video.duration-.05));
      }, {once:true});
      video.addEventListener('error',()=>{find('.v-error')?.removeAttribute('hidden');});
      clock = () => video.currentTime;
      if (id==='demo') {
        const buttons = [...stage.querySelectorAll('[data-chapter]')];
        const updateChapter = () => {
          let index = 0;
          chapters.forEach((c,i) => { if (c.at<=video.currentTime+.015) index=i; });
          buttons.forEach((el,i) => el.setAttribute('aria-pressed',String(i===index)));
        };
        buttons.forEach((el,i)=>el.onclick=()=>{
          video.currentTime=chapters[i].at;
          play();
        });
        video.ontimeupdate = updateChapter;
        updateChapter();
      }
      play();
    }
    host.scrollTop=0;
  }

  function showFigure(stage,item) {
    stage.innerHTML = `
    <div class="figure-window" tabindex="0" aria-label="Zoomable figure">
      <img draggable="false" src="assets/${item.file}" alt="${item.alt}">
    </div>
    <div class="figure-tools">
      ${btn('prev','left','Previous figure')}
      <div>${btn('minus','minus','Zoom out')}<button class="fit" data-action="fit" type="button" aria-label="Fit figure to window" title="Fit to window">Fit</button>${btn('plus','plus','Zoom in')}</div>
      ${btn('next','right','Next figure')}
    </div>`;
    const frame = find('.figure-window'), img = frame.querySelector('img');
    let zoom = 1, drag;
    function update(next) {
      const x = (frame.scrollLeft + frame.clientWidth/2)/frame.scrollWidth;
      const y = (frame.scrollTop + frame.clientHeight/2)/frame.scrollHeight;
      zoom = Math.max(1,Math.min(5,next));
      frame.style.setProperty('--zoom',zoom);
      frame.classList.toggle('zoomed',zoom>1);
      frame.scrollLeft = frame.scrollWidth*x-frame.clientWidth/2;
      frame.scrollTop = frame.scrollHeight*y-frame.clientHeight/2;
      find('.fit').textContent=zoom===1?'Fit':Math.round(zoom*100)+'%';
      find('[data-action=minus]').disabled=zoom<=1;
      find('[data-action=plus]').disabled=zoom>=5;
    }
    find('[data-action=plus]').onclick = ()=>update(zoom+.5);
    find('[data-action=minus]').onclick = ()=>update(zoom-.5);
    find('[data-action=fit]').onclick = ()=>update(1);
    img.ondblclick = ()=>update(zoom===1?2:1);
    frame.onpointerdown = e => {
      if (e.pointerType!=='mouse' || zoom===1 || e.button!==0) return;
      drag=[e.clientX+frame.scrollLeft,e.clientY+frame.scrollTop];
      frame.setPointerCapture(e.pointerId);
    };
    frame.onpointermove = e => {
      if (!drag) return;
      frame.scrollLeft=drag[0]-e.clientX;
      frame.scrollTop=drag[1]-e.clientY;
    };
    frame.onpointerup = frame.onlostpointercapture = ()=>{drag=null;};
    update(1);
  }

  function move(direction) {
    const collection = figure?figures:scenes;
    const index = collection.findIndex(v=>v.id===id);
    if (index===-1) return;
    navigate(collection[(index+direction+collection.length)%collection.length].id, mode);
    find(direction>0?'[data-action=next]':'[data-action=prev]')?.focus({preventScroll:true});
  }
  host.onclick = e=>{
    const control = e.target.closest('button,a');
    if(!control) return;
    const {action,scene:nextID,focus,detach,view,mode:targetMode} = control.dataset;
    if (detach || (inline && view)) {
      if (inline) pause();
      const key = detach || targetMode;
      const jump = mode==='compare' && key!=='compare' ? clipTime(id,key,clock()) : clock();
      control.href = viewerURL(id,key==='default'?null:key,jump);
      if (view) control.dataset.time = jump;
      if (detach && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
        e.preventDefault();
        popOut(control.href);
      }
    }
    if (nextID) {
      navigate(nextID,mode);
      find('[data-scene="'+nextID+'"]')?.focus({preventScroll:true});
    }
    if (focus) navigate(id,focus,clipTime(id,focus,clock()));
    if (action==='close') onClose?.();
    if (action==='next' || action==='prev') move(action==='next'?1:-1);
    if (action==='chapter') navigate('demo',null,scene.at);
    if (action==='compare' || action==='render' || action==='excerpt') {
      if (mode!==action) navigate(id,action,focus && action==='compare' ? timelineTime(id,mode,clock()) : 0);
      find('[data-action="'+action+'"]')?.focus({preventScroll:true});
    }
  };
  function keys(e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest('video, input, select, .figure-window')) return;
    if (e.key==='ArrowLeft' || e.key==='ArrowRight') move(e.key==='ArrowRight'?1:-1);
  }
  if (!inline) document.addEventListener('keydown',keys);
  navigate(initialID,initialMode,initialTime);
  return {pause:()=>pause?.(),destroy(){
    clear();
    host.onclick=null;
    document.removeEventListener('keydown',keys);
  }};
}
// The PSNR video spans the experiment. A shorter method clip must never restart
// while the other methods continue training. Drift is measured in video seconds.
function syncPlayers(stage,start) {
  const videos = [...stage.querySelectorAll('video')];
  const tags = [...stage.querySelectorAll('.end-tag')];
  const master = videos.at(-1);
  const schedules = videos.map(v=>timing(v.closest('[data-track]').dataset.track, videos.length===3));
  const targetTime = (i,t)=>Math.max(0,Math.min(videos[i].duration,t*schedules[i].rate-schedules[i].offset));
  const finished = (i,t)=>targetTime(i,t)>=videos[i].duration-.001;
  const playButton = stage.querySelector('[data-action=play]');
  const scrub = stage.querySelector('input');
  const speed = stage.querySelector('select');
  const status = stage.querySelector('.sync-note');
  const elapsed = stage.querySelector('.elapsed');
  const total = stage.querySelector('.total');
  let ready=false, playing=true, disposed=false, seeking=false, pending=start || 0;
  let frame=0, lastSync=0, userSeek=false;
  const time = () => ready ? master.currentTime : pending;
  const instruction = status.textContent;
  function render() {
    playButton.innerHTML=icon(playing?'pause':'play');
    playButton.title=playing?'Pause all methods':'Play all methods';
    playButton.setAttribute('aria-label',playButton.title);
  }
  function showTime() {
    const t = time();
    if (!seeking) scrub.value=t;
    elapsed.textContent=clockText(t);
    tags.forEach((tag,i)=>{
      tag.hidden = !finished(i,t) || !finished(i,master.duration-.05);
    });
  }
  function pauseTracks() { videos.forEach(v=>v.pause()); }
  function seekTo(t) {
    pending=t;
    if (!ready) return;
    videos.forEach((v,i)=>{v.currentTime=targetTime(i,t);});
    showTime();
  }
  function pause() {
    playing=false;
    cancelAnimationFrame(frame);
    pauseTracks();
    render();
    showTime();
  }
  function handleBlock(error) {
    if (disposed || error.name==='AbortError') return;
    pause();
    status.textContent='Press Play to start the synchronized videos.';
  }
  function play() {
    playing=true;
    render();
    if(!ready || disposed || seeking) return;
    status.textContent=instruction;
    if(master.ended || time()>=master.duration-.015) seekTo(0);
    videos.forEach((v,i)=>{
      v.playbackRate=Number(speed.value)*schedules[i].rate;
      if (!finished(i,time())) v.play().catch(handleBlock);
    });
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(tick);
  }
  function tick(now) {
    if (!playing || disposed || seeking) return;
    if (now-lastSync>75) {
      lastSync=now;
      showTime();
      const position = time();
      const stalled=videos.some((v,i)=>targetTime(i,position)<v.duration-.04 && v.readyState<3 && !v.seeking && !v.ended);
      if(stalled && !master.paused) {
        pauseTracks();
        status.textContent='Buffering videos…';
      } else if (!stalled && master.paused && !master.ended) {
        play();
        return;
      } else if (!stalled) {
        for(const [i,v] of videos.entries()) {
          if(v===master || v.seeking) continue;
          const targetPosition=targetTime(i,position);
          if(finished(i,position)) {
            if(!v.paused) v.pause();
            if(v.currentTime<v.duration-.05) v.currentTime=v.duration;
          } else {
            const drift=v.currentTime-targetPosition;
            const rate=Number(speed.value)*schedules[i].rate;
            if(Math.abs(drift)>.095*rate) v.currentTime=targetPosition;
            const target=rate*(Math.abs(drift)>.014 ? (drift>0 ? .94 : 1.06) : 1);
            if (Math.abs(v.playbackRate-target)>.005) v.playbackRate=target;
            if(v.paused && targetPosition<v.duration-.06) v.play().catch(handleBlock);
          }
        }
      }
    }
    frame=requestAnimationFrame(tick);
  }
  function loaded() {
    if (ready || disposed || !videos.every(v=>Number.isFinite(v.duration))) return;
    ready=true;
    scrub.max=master.duration;
    total.textContent=clockText(master.duration);
    status.textContent=instruction;
    if (pending>=master.duration-.015) {
      seekTo(master.duration);
      pause();
    } else {
      seekTo(pending);
      if (playing) play();
    }
  }
  videos.forEach(v=>{
    v.muted=true;
    v.addEventListener('loadedmetadata',loaded);
    v.onerror=()=>{
      if(disposed) return;
      pause();
      status.textContent='A clip could not load. Open its separate window to check the file.';
    };
  });
  master.onended=()=>{pause(); seekTo(master.duration);};
  playButton.onclick=()=>playing?pause():play();
  speed.onchange=()=>videos.forEach((v,i)=>{v.playbackRate=Number(speed.value)*schedules[i].rate;});
  scrub.oninput=()=>{
    if (!seeking) {
      userSeek=playing;
      seeking=true;
      pauseTracks();
    }
    seekTo(scrub.valueAsNumber);
  };
  scrub.onchange=scrub.onblur=()=>{
    if(!seeking) return;
    seeking=false;
    if(userSeek && time()<master.duration) play();
    else pause();
  };
  status.textContent='Loading comparison…';
  render();
  loaded();
  return {time,pause,destroy(){
    disposed=true;
    cancelAnimationFrame(frame);
    videos.forEach(v=>{v.onerror=null;v.onended=null;});
    pauseTracks();
  }};
}

if (document.body.classList.contains('standalone')) {
  const params = new URLSearchParams(location.search);
  const time = Number(params.get('t'));
  mountViewer(document.getElementById('viewer'),params.get('item'),params.get('mode'),Number.isFinite(time) && time>=0?time:0);
}
