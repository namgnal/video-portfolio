'use strict';
const $ = (selector) => document.querySelector(selector);
let catalog, activeFilter = '精选', previousFocus, requestedStart = 0;
const dialog = $('#player-dialog'), video = $('#video-player');
const icons = {
  douyin: '<svg class="account-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 3h3c.3 2.3 1.5 3.7 4 4v3a8 8 0 0 1-4-1.2V16a6 6 0 1 1-6-6h1v3h-1a3 3 0 1 0 3 3V3z"/></svg>',
  bili: '<svg class="account-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 2 4 4h4l4-4 1.5 1.5L17 6h3a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H4a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3h3L4.5 3.5 6 2zm-2 7v10h16V9H4zm3 3h2v4H7v-4zm8 0h2v4h-2v-4z"/></svg>'
};
function escapeHTML(value) { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function durationLabel(seconds) { const total = Math.round(seconds);return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`; }
function linkMarkup(link, className='') { return `<a class="${className}" href="${escapeHTML(link.url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(link.label)}</a>`; }
function card(item) {
  return `<article class="work-card" data-card="${item.id}">
    <button class="poster-button" data-work="${item.id}" aria-label="播放${escapeHTML(item.title)}"><img src="${item.poster}" alt="${escapeHTML(item.title)}的实际视频画面" loading="lazy" width="1280" height="720"><span class="small-play" aria-hidden="true"></span><span class="duration">${durationLabel(item.duration)}</span></button>
    <div class="card-meta"><span>${escapeHTML(item.category)}</span><span class="status">${escapeHTML(item.status)}</span></div><h3>${escapeHTML(item.title)}</h3><p>${escapeHTML(item.subtitle)}</p>
    <div class="card-actions"><button class="detail-button" data-work="${item.id}">观看与创作说明</button>${item.links.map(l=>linkMarkup(l)).join('')}</div></article>`;
}
function renderWorks() {
  const code = catalog.items.filter(i=>i.kind === 'code');
  const filtered = code.filter(i=>activeFilter === '全部' || (activeFilter === '精选' ? i.featured : i.category === activeFilter));
  $('#work-grid').innerHTML = filtered.map(card).join('');
  $('#result-count').textContent = `${activeFilter} · ${filtered.length} 部作品${activeFilter === '精选' ? ' / 覆盖 7 类创作形式' : ''}`;
  document.querySelectorAll('[data-filter]').forEach(b=>{const active=b.dataset.filter===activeFilter;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
}
function openWork(id, start = 0) {
  const item = catalog?.items.find(i=>i.id===id);if(!item)return;
  const moment = item.moments?.find(m=>m.start===Number(start));
  requestedStart = moment ? 0 : (Number.isFinite(Number(start)) ? Math.max(0, Number(start)) : 0);
  previousFocus=document.activeElement;
  $('#player-category').textContent=item.kind==='ai'?'生成式 AI 视频':`${item.category} · Vibe Coding`;
  $('#player-title').textContent=moment?`${item.title} · ${moment.title}`:item.title;
  $('#player-status').textContent=moment?`发布成片节选 · ${durationLabel(moment.start)}–${durationLabel(moment.start+moment.duration)}`:item.status;
  $('#player-duration').textContent=durationLabel(moment?.duration??item.duration);
  $('#player-description').textContent=moment?moment.description:item.description;
  $('#player-role').textContent=item.role;
  $('#player-tags').innerHTML=item.tags.map(t=>`<span>${escapeHTML(t)}</span>`).join('');
  $('#player-links').innerHTML=(moment?`<button class="text-button" data-work="${item.id}">观看完整视频</button>`:'')+item.links.map(l=>linkMarkup(l)).join('');
  $('#video-error').hidden=true;
  dialog.classList.toggle('portrait',item.height>item.width);
  video.pause();video.poster=item.poster;video.src=moment?.media??item.media;video.load();
  if(!dialog.open)dialog.showModal();
  document.body.classList.add('modal-open');
  video.play().catch(()=>{});
  $('#close-player').focus({preventScroll:true});
}
function closePlayer(){if(dialog.open)dialog.close();}
function revealEvidence(hash){const target=document.getElementById(hash.replace(/^#/,''));if(target instanceof HTMLDetailsElement)target.open=true;}
window.addEventListener('hashchange',()=>revealEvidence(location.hash));
dialog.addEventListener('close',()=>{requestedStart=0;video.pause();video.removeAttribute('src');video.load();document.body.classList.remove('modal-open');previousFocus?.focus({preventScroll:true});});
dialog.addEventListener('click',e=>{if(e.target===dialog){const box=dialog.getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)closePlayer();}});
$('#close-player').addEventListener('click',closePlayer);
video.addEventListener('error',()=>{if(video.getAttribute('src'))$('#video-error').hidden=false;});
video.addEventListener('loadedmetadata',()=>{if(requestedStart>0&&Number.isFinite(video.duration)){video.currentTime=Math.min(requestedStart,Math.max(0,video.duration-.1));}});
document.addEventListener('click',e=>{
  const anchor=e.target.closest('a[href^="#"]');if(anchor)revealEvidence(anchor.hash);
  const play=e.target.closest('[data-work]');if(play){openWork(play.dataset.work,play.dataset.start);return;}
  const filter=e.target.closest('[data-filter]');if(filter){activeFilter=filter.dataset.filter;renderWorks();}
});
async function init(){
  const response=await fetch('./catalog.json');if(!response.ok)throw new Error(`Catalog: ${response.status}`);
  catalog=await response.json();
  $('#case-code').textContent=catalog.caseCode;
  $('#grass-case-code').textContent=catalog.grassCaseCode;
  revealEvidence(location.hash);
  document.querySelectorAll('[data-accounts]').forEach(el=>{el.innerHTML=catalog.accounts.map(a=>`<a class="account-link" href="${escapeHTML(a.url)}" target="_blank" rel="noopener noreferrer">${a.platform==='抖音'?icons.douyin:icons.bili}<span>${a.platform==='哔哩哔哩'?'B站':a.platform}主页</span><span class="nickname">${escapeHTML(a.nickname)}</span></a>`).join('');});
  renderWorks();$('#ai-grid').innerHTML=catalog.items.filter(i=>i.kind==='ai').map(card).join('');
  $('#archive-links').innerHTML=catalog.archive.map(w=>`<div class="archive-item"><p>${escapeHTML(w.title)}</p>${w.links.map(l=>linkMarkup(l)).join('')}</div>`).join('');
}
init().catch(error=>{console.error(error);$('#page-error').hidden=false;$('#result-count').textContent='作品加载失败';});
