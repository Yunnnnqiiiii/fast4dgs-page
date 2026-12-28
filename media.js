// Scene timecodes are in seconds in the original 1080p demo. The gallery has its own order.
const scenes = [
  {id:'corgi', title:'Corgi', dataset:'SelfCap', at:18.80, description:'A corgi follows a basketball player in a courtyard.'},
  {id:'flowers', title:'Flower arranging', dataset:'Meeting Room', at:1.90, description:'A person trims stems and arranges them in a vase.'},
  {id:'flame-steak', title:'Flame steak', dataset:'Neural3DV', at:106.134, description:'A cook sears a steak with a torch.'},
  {id:'vr', title:'VR headset', dataset:'Meeting Room', at:56.434, description:'A seated person puts on a VR headset and picks up two controllers.'},
  {id:'bike', title:'Bicycle', dataset:'SelfCap', at:72.134, description:'A person lifts and turns a bicycle in a courtyard.'},
  {id:'spinach', title:'Cook spinach', dataset:'Neural3DV', at:92.134, description:'A cook tosses spinach in a pan.'},
  {id:'discussion', title:'Discussion', dataset:'Meeting Room', at:42.267, description:'Three people talk across a table.'}
];
const optimizer = {id:'optimizer', title:'Block Newton vs. Adam', dataset:'SelfCap · Corgi', at:116.734};
const chapters = [...scenes,optimizer].sort((a,b) => a.at-b.at);
const figures = [
  {id:'convergence', title:'Convergence on Corgi', label:'Figure 1', file:'teaser.png', alt:'On Corgi, the four views at 0.1, 1, 4 and 8 minutes score 22.30, 27.58, 28.93 and 29.30 dB. Fast4DGS averages 29.25 dB at 8 minutes. SharpTimeGS averages 29.21 dB at 45 minutes.'},
  {id:'hessian', title:'Hessian structure', label:'Figure 2', file:'4dgs2.png', alt:'Normalized Hessian magnitudes. The global matrix is sparse. Within a Gaussian, the strongest interactions group into motion, shape and color.'},
  {id:'table1', title:'Benchmark results', label:'Table 1', file:'table1.png', alt:'Quantitative comparison of ten methods on Neural3DV, Meeting Room and SelfCap. Bold and underlined numbers mark the best and second-best results.'},
  {id:'comparison', title:'Test-view comparisons', label:'Figure 3', file:'comp1.png', alt:'Ground truth and six methods on SelfCap, Meeting Room and Neural3DV, with PSNR, training time and detail crops.'},
  {id:'detail', title:'Detail crops', label:'Figure 6', file:'cam2.png', alt:'Enlarged details of a face, headset and corgi across five methods and ground truth.'}
];
const trackNames = {
  render:'Novel view', fast4dgs:'Fast4DGS', sharptimegs:'SharpTimeGS', 'fastgs-d3dgs':'FastGS-D3DGS',
  psnr:'PSNR curve', 'block-newton':'Block Newton', adam:'Adam'
};
function trackList(id) {
  return id === 'optimizer' ? ['block-newton','adam','psnr'] : ['fast4dgs','sharptimegs','fastgs-d3dgs','psnr'];
}
function mediaURL(id, track) { return 'assets/scenes/' + id + '/' + track + '.mp4'; }
function viewerURL(id, mode, time) {
  const query = new URLSearchParams({item:id});
  if (mode) query.set('mode',mode);
  if (Number.isFinite(time) && time > 0) query.set('t',time.toFixed(3));
  return 'viewer.html?' + query;
}
function clockText(seconds) {
  const t = Number.isFinite(seconds) ? Math.max(0,Math.floor(seconds)) : 0;
  return Math.floor(t/60) + ':' + String(t%60).padStart(2,'0');
}
const paths = {
  file:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 12h8M8 16h6"/>',
  play:'<path d="M6.5 4.8a1 1 0 0 1 1.52-.85l12 7.2a1 1 0 0 1 0 1.7l-12 7.2a1 1 0 0 1-1.52-.85Z" fill="currentColor" stroke="none"/>',
  pause:'<path d="M7.8 5.5v13m8.4-13v13" stroke-width="4"/>',
  cite:'<path d="M9 3H7a2 2 0 0 0-2 2v4a3 3 0 0 1-3 3 3 3 0 0 1 3 3v4a2 2 0 0 0 2 2h2m6-18h2a2 2 0 0 1 2 2v4a3 3 0 0 0 3 3 3 3 0 0 0-3 3v4a2 2 0 0 1-2 2h-2"/>',
  arrow:'<path d="M5 19 19 5M6 5h13v13"/>',
  pop:'<rect x="9" y="3" width="12" height="12" rx="2"/><path d="M6 8H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-1"/>',
  expand:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/>',
  plus:'<path d="M5 12h14M12 5v14"/>', minus:'<path d="M5 12h14"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  left:'<path d="m10 5-7 7 7 7m-7-7h18"/>', right:'<path d="m14 5 7 7-7 7m7-7H3"/>',
  up:'<path d="m5 10 7-7 7 7m-7-7v18"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  split:'<path d="M5 9 2 12l3 3M19 9l3 3-3 3M12 5v14"/>',
  menu:'<path d="M3 7h18M3 17h18"/>', chevron:'<path d="m6 9 6 6 6-6"/>'
};
function icon(name) {
  return '<svg class="icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths[name]+'</svg>';
}
function setIcons(root) {
  root.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });
}
function popOut(url) {
  const w = Math.min(1160, screen.availWidth-32);
  const h = Math.min(850, screen.availHeight-55);
  window.open(url, '_blank', 'popup,noopener,resizable,scrollbars,width='+w+',height='+h);
}
