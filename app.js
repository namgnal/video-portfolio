'use strict';
const $ = (selector) => document.querySelector(selector);
let catalog, pendingPlay, activeFilter = '精选', previousFocus, requestedStart = 0;
const dialog = $('#player-dialog'), video = $('#video-player');
const icons = {
  github: '<svg class="account-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.86c-2.78.6-3.37-1.18-3.37-1.18-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.89 1.52 2.34 1.08 2.91.83.09-.65.35-1.08.64-1.33-2.22-.25-4.56-1.11-4.56-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02a9.6 9.6 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.4.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.94.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2z"/></svg>',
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
  $('#result-count').textContent = `${activeFilter} · ${filtered.length} 部作品${activeFilter === '精选' ? ` / 覆盖 ${new Set(filtered.map(i=>i.category)).size} 类创作形式` : ''}`;
  document.querySelectorAll('[data-filter]').forEach(b=>{const active=b.dataset.filter===activeFilter;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));});
}
const quality = $('#quality');
const hdButton = $('#quality-hd');
const lightButton = $('#quality-light');
const notice = $('#quality-notice');
let stream = null, currentItem = null, isHD = false;
function detachStream(){
  const old = stream;
  stream = null;
  if (old) old.destroy();
}
function switchSource(high, start, resume, message = '') {
  video.pause();
  detachStream();
  const item = currentItem;
  requestedStart = start;
  const useMse = !!(item.stream && window.Hls?.isSupported());
  const supported = useMse || !!video.canPlayType('application/vnd.apple.mpegurl');
  isHD = !!(high && item.stream && supported);
  quality.hidden = !item.stream;
  hdButton.disabled = !supported;
  hdButton.setAttribute('aria-pressed', String(isHD));
  lightButton.setAttribute('aria-pressed', String(!isHD));
  notice.textContent = item.stream && !supported ? '此浏览器暂不支持原画播放，已使用流畅版。' : message;
  $('#video-error').hidden = true;
  if (isHD && useMse) {
    const hls = new Hls({startPosition:start, maxBufferLength:14, maxMaxBufferLength:22, backBufferLength:10});
    stream = hls;
    hls.on(Hls.Events.ERROR, (_,report)=>{
      if (stream===hls && report.fatal) playableFallback();
    });
    hls.loadSource(item.stream);
    hls.attachMedia(video);
  } else {
    video.src = isHD ? item.stream : item.media;
    video.load();
  }
  if (resume) video.play().catch(()=>{});
}
function playableFallback(){
  if (!isHD || !currentItem?.stream) return;
  switchSource(false, video.currentTime || requestedStart, !video.paused, '原画加载失败，已切换到流畅版。');
}
function chooseQuality(high){
  if (isHD !== high && currentItem?.stream) {
    switchSource(high, video.readyState ? video.currentTime : requestedStart, !video.paused);
  }
}
hdButton.onclick = () => chooseQuality(true);
lightButton.onclick = () => chooseQuality(false);
function openWork(id, start = 0, playNow = true) {
  if(!catalog){pendingPlay={id,start};return;}
  const item = catalog?.items.find(i=>i.id===id);if(!item)return;
  const moment = item.moments?.find(m=>m.start===Number(start));
  requestedStart = moment ? 0 : (Number.isFinite(Number(start)) ? Math.max(0, Number(start)) : 0);
  if(!dialog.open)previousFocus=document.activeElement;
  $('#player-category').textContent=item.kind==='ai'?'生成式 AI 视频':`${item.category} · Vibe Coding`;
  $('#player-title').textContent=moment?`${item.title} · ${moment.title}`:item.title;
  $('#player-status').textContent=moment?`发布成片节选 · ${durationLabel(moment.start)}–${durationLabel(moment.start+moment.duration)}`:item.status;
  $('#player-duration').textContent=durationLabel(moment?.duration??item.duration);
  $('#player-cues').innerHTML=(item.cues||[]).map(([time,label])=>
    `<button class="cue-button" type="button" data-cue="${time}">${durationLabel(time)}　${escapeHTML(label)}</button>`
  ).join('');
  $('#player-description').textContent=moment?moment.description:item.description;
  $('#player-role').textContent=item.role;
  $('#player-tags').innerHTML=item.tags.map(t=>`<span>${escapeHTML(t)}</span>`).join('');
  $('#player-links').innerHTML=(moment?`<button class="text-button" data-work="${item.id}">观看完整视频</button>`:'')+item.links.map(l=>linkMarkup(l)).join('');
  if(item.related) $('#player-links').insertAdjacentHTML('beforeend',
    `<button type="button" class="text-button" data-work="${escapeHTML(item.related.id)}">${escapeHTML(item.related.label)}</button>`);
  $('#video-error').hidden=true;
  dialog.classList.toggle('portrait',item.height>item.width);
  currentItem = moment ? {...item,media:moment.media,stream:null} : item;
  video.poster=item.poster;
  switchSource(true,requestedStart,playNow);
  if(!dialog.open)dialog.showModal();
  document.body.classList.add('modal-open');
  dialog.scrollTop=0;$('.player-info').scrollTop=0;

  $('#close-player').focus({preventScroll:true});
}
function closePlayer(){if(dialog.open)dialog.close();}
function revealEvidence(hash){const target=document.getElementById(hash.replace(/^#/,''));if(target instanceof HTMLDetailsElement)target.open=true;}
function openFromHash(){
  const match=/^#watch-([a-z0-9_-]+)$/.exec(location.hash);
  if(match&&catalog?.items.some(i=>i.id===match[1]))openWork(match[1],0,false);
  else revealEvidence(location.hash);
}
window.addEventListener('hashchange',openFromHash);
$('#player-cues').addEventListener('click',e=>{
  const btn=e.target.closest('[data-cue]');
  if(!btn)return;
  requestedStart=Number(btn.dataset.cue);
  if(video.readyState>=1) video.currentTime=requestedStart;
  video.play().catch(()=>{});
});
const handNote=$('#ink-copy').textContent;
const frameNotes={
  '180':{name:'雨中伸手',copy:handNote},
  '148':{name:'灯下侧影',copy:'初版里，长发和后脑的交界很硬，脸部和衣料上也有明显的颗粒。我要求修整发根，减轻人物表面的纹理。对照发髻边缘和脸侧，还能看到窗外保留的水墨层次。'}
};
document.querySelectorAll('[data-ink]').forEach(btn=>btn.addEventListener('click',()=>{
  const time=btn.dataset.ink;
  const note=frameNotes[time];
  document.querySelectorAll('[data-ink]').forEach(other=>other.setAttribute('aria-pressed',String(btn===other)));
  for(const [id,version,label] of [['#ink-old','draft','初版'],['#ink-new','final','修订版']]){
    $(id).src=`./assets/guixin-${time}-${version}.jpg`;
    $(id).alt=label+'，'+note.name;
  }
  $('#ink-copy').textContent=note.copy;
  const start=Number(time)-3;
  $('#ink-play').dataset.start=start;
  $('#ink-play').textContent='从 '+durationLabel(start).padStart(5,'0')+' 看动作';
}));
dialog.addEventListener('close',()=>{
  if(location.hash.startsWith('#watch-'))history.replaceState(null,'',location.pathname+location.search);
  currentItem=null;isHD=false;detachStream();
  requestedStart=0;video.pause();video.removeAttribute('src');video.load();document.body.classList.remove('modal-open');previousFocus?.focus({preventScroll:true});});
dialog.addEventListener('click',e=>{if(e.target===dialog){const box=dialog.getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)closePlayer();}});
$('#close-player').addEventListener('click',closePlayer);
video.addEventListener('error',()=>{
  if(!currentItem || !video.error)return;
  if(isHD)playableFallback();
  else $('#video-error').hidden=false;
});
video.addEventListener('loadedmetadata',()=>{if(requestedStart>0&&Number.isFinite(video.duration)){video.currentTime=Math.min(requestedStart,Math.max(0,video.duration-.1));}});
document.addEventListener('click',e=>{
  const anchor=e.target.closest('a[href^="#"]');if(anchor)revealEvidence(anchor.hash);
  const play=e.target.closest('[data-work]');if(play){openWork(play.dataset.work,play.dataset.start);return;}
  const filter=e.target.closest('[data-filter]');if(filter){activeFilter=filter.dataset.filter;renderWorks();}
});
async function init(){
  const response=await fetch('./catalog.json?v=hd-1214a');
  if(!response.ok)throw new Error(`Catalog: ${response.status}`);
  catalog=await response.json();
  $('#case-code').textContent=catalog.caseCode;
  $('#grass-case-code').textContent=catalog.grassCaseCode;
  if(pendingPlay)openWork(pendingPlay.id,pendingPlay.start);
  else openFromHash();
  document.querySelectorAll('[data-accounts]').forEach(el=>{el.innerHTML=catalog.accounts.map(a=>`<a class="account-link" href="${escapeHTML(a.url)}" target="_blank" rel="noopener noreferrer">${a.platform==='抖音'?icons.douyin:a.platform==='GitHub'?icons.github:icons.bili}<span>${a.platform==='哔哩哔哩'?'B站':a.platform}主页</span><span class="nickname">${escapeHTML(a.nickname)}</span></a>`).join('');});
  renderWorks();$('#ai-grid').innerHTML=catalog.items.filter(i=>i.kind==='ai').map(card).join('');
  $('#archive-links').innerHTML=catalog.archive.map(w=>`<div class="archive-item"><p>${escapeHTML(w.title)}</p>${w.links.map(l=>linkMarkup(l)).join('')}</div>`).join('');
}
init().catch(error=>{console.error(error);$('#page-error').hidden=false;$('#result-count').textContent='作品加载失败';});
