'use strict';

const $ = selector => document.querySelector(selector);
setIcons(document);
const menu = $('.menu');
const nav = $('#links');
const mobileNav = matchMedia('(max-width: 760px)');
function setMenu(open) {
  nav.classList.toggle('visible', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.innerHTML = icon(open ? 'close' : 'menu');
}
function updateMenu() {
  menu.hidden = !mobileNav.matches;
  $('.expand-info').hidden = !mobileNav.matches;
  setMenu(false);
}
menu.onclick = () => setMenu(!nav.classList.contains('visible'));
document.addEventListener('click', e => {
  if (nav.classList.contains('visible') && !e.composedPath().includes(menu)) setMenu(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('visible')) {
    setMenu(false);
    menu.focus();
  }
});
mobileNav.addEventListener('change', updateMenu);
updateMenu();
$('.expand-info').onclick = e => {
  const open = $('.affiliations').classList.toggle('full');
  e.currentTarget.setAttribute('aria-expanded',String(open));
  e.currentTarget.innerHTML = (open ? 'Collapse affiliations' : 'Full affiliations') + icon('chevron');
};

const links = [...nav.querySelectorAll('a')];
let activeLink;
function highlight() {
  const y = Math.min(165, innerHeight * .32);
  let current = links.filter(a => $(a.hash).getBoundingClientRect().top <= y).pop() || links[0];
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) current = links.at(-1);
  if (activeLink === current) return;
  activeLink = current;
  links.forEach(a => a === current ? a.setAttribute('aria-current','location') : a.removeAttribute('aria-current'));
}
addEventListener('scroll',highlight,{passive:true});
addEventListener('resize',highlight);
highlight();

const dialog = $('.modal');
let viewer;
document.addEventListener('click', e => {
  const link = e.target.closest('a[data-view]');
  if (!link || e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  if (typeof dialog.showModal !== 'function') return;
  e.preventDefault();
  dialog.showModal();
  viewer = mountViewer($('#viewer'), link.dataset.view, link.dataset.mode || null, Number(link.dataset.time) || 0, () => dialog.close());
  dialog.querySelector('.close-viewer').focus({preventScroll:true});
});
dialog.addEventListener('click',e => {
  if (e.target === dialog) dialog.close();
});
dialog.addEventListener('close',() => {
  viewer?.destroy();
  viewer = null;
});
function openDemoHash() {
  if (location.hash === '#demo' && !dialog.open) $('[data-view=demo]').click();
}
window.addEventListener('hashchange',openDemoHash);
openDemoHash();

// Load only as Results approaches. Start on the two 5,000-iteration frames
// and the complete curve, just like the end of the synchronized comparison.
const study = $('#optimizer');
let studyPlayer;
const studyObserver = new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting) {
    studyPlayer ??= mountViewer(study, 'optimizer', 'compare', 5);
  } else {
    studyPlayer?.pause();
  }
}, {rootMargin:'280px 0px'});
studyObserver.observe(study);

const copy = $('#copy');
const citation = $('#bibtex');
if(location.protocol==='file:') {
  const fileLink = document.querySelector('.citation a[download]');
  fileLink.download='fast4dgs.bib';
  fileLink.href='data:text/plain;charset=utf-8,'+encodeURIComponent(citation.textContent+'\n');
}
copy.hidden = false;
let reset;
copy.onclick = async () => {
  clearTimeout(reset);
  let done = false;
  try {
    if (location.protocol==='file:' || !navigator.clipboard) throw new Error('Use selection');
    await navigator.clipboard.writeText(citation.textContent);
    done = true;
  } catch {
    const selection = window.getSelection();
    const range = new Range();
    range.selectNodeContents(citation);
    selection.removeAllRanges();
    selection.addRange(range);
    try { done = document.execCommand('copy'); } catch { /* Keep the selection. */ }
    if (done) selection.removeAllRanges();
  }
  copy.innerHTML = done ? icon('check')+'Copied' : 'Text selected';
  $('#copy-status').textContent = done ? 'BibTeX copied.' : 'Select Copy from your browser menu.';
  reset = setTimeout(()=>{
    copy.innerHTML = icon('copy')+'Copy BibTeX';
    $('#copy-status').textContent = '';
  },2400);
};
