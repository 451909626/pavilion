const tabs = [['home','首页','grid'],['network','拓扑','mesh'],['activity','活动','pulse'],['directory','地址簿','book']];
const pages = {home:homeView, network:networkView, services:servicesView, paths:pathsView, directory:directoryView};
if (!editor) pages.activity = activityView;
// Offline imports may describe devices and paths. Plain bookmarks need neither view.
function available(id) {
  if (!has(pages,id)) return false;
  if (!editor || id==='home') return true;
  if (id==='directory') return devices.size>0 || services.size>0;
  if (id==='network') return devices.size>0;
  return [...services.values()].some(hasPath);
}
const syncArtwork = boot.poetry ? syncPoem : tendFloat;
const scopes = [['all','全部'],['pinned','星标'],['lan','局域网'],['private','私域']];
// A region is only rewritten when its markup changes. A live sample that changes nothing
// leaves focus, hover and running transitions alone.
const painted = new Map();
function paint(selector, html) {
  if (painted.get(selector) === html) return false;
  painted.set(selector, html);
  $(selector).innerHTML = html;
  return true;
}
let entering = true;
function render() {
  // Newly inserted search results and live samples must be visible immediately.
  if (!entering) $('main').classList.remove('enter');
  const map = mapPages.includes(page);
  const focus = document.activeElement;
  const prev = focus?.closest('#view,#controls,#mast') && focus.outerHTML.split('>')[0];
  const view = page==='home' ? 'home' : 'sub', turned = document.body.dataset.view!==view;
  document.body.dataset.view = view;
  const blank = editor && !services.size && !devices.size;
  document.body.toggleAttribute('data-blank', Boolean(blank));
  if (editor) {
    paint('#sync', blank ? '' : '<button class="manage" data-manage>管理入口</button>');
    paint('#context','本地配置');
  }
  const diagrams = mapTabs.filter(([id])=>available(id));
  const navigation = blank ? [] : tabs.filter(([id])=>id==='network' ? diagrams.length : available(id));
  paint('#nav', navigation.map(([id,label,mark])=>
    `<a href="#${id==='network'?diagrams[0][0]:id}" ${(page===id || (map && id==='network'))?'aria-current="page"':''}>${icon(mark)}${label}</a>`).join(''));
  paint('#mast', page==='home' ? homeMast() :
    `<div class="page-head"><h1>${map?'网络拓扑':page==='directory'?'地址簿':'网络活动'}</h1>${map && diagrams.length>1?segment(diagrams,'page',page):''}</div>`);
  paint('#controls', page==='home' ? (boot.poetry ? gardenScope(scopes) : segment(scopes,'scope',scope))
    : map && page!=='paths' && (page==='network'?devices.size:[...services.values()].some(s=>hasPath(s) && serviceMatches(s)))
      ? `<button id="export" class="secondary">${icon('save')}导出 SVG</button>` : '');
  paint('#view', pages[page]());
  if (page==='network') highlightNode(selected);
  if (prev && !focus.isConnected) $$('#view [tabindex],#view button,#view a,#controls button,#mast button,#view input')
    .find(el=>el.outerHTML.split('>')[0]===prev)?.focus({preventScroll:true});
  if (turned) syncArtwork();
  if (entering) {
    entering = false;
    const stage = $('main');
    stage.classList.remove('enter');
    void stage.offsetWidth;
    stage.classList.add('enter');
  }
  document.title = (page==='home'?site.title:map?mapTabs.find(t=>t[0]===page)[1]:page==='directory'?'地址簿':'网络活动')+' · Pavilion · 兰亭';
}
function navigate(id,keepSelection=false) {
  if ($('#detail').open) $('#detail').close();
  if (!keepSelection) selected = '';
  if (page !== id || keepSelection) {
    query = $('#query').value = '';
    scope = 'all';
  }
  const before = page;
  page = available(id) ? id : 'home';
  entering ||= page !== before;
  if (location.hash !== '#'+page) {
    try { history.pushState(null,'','#'+page); } catch { location.hash=page; }
  }
  render();
}
function selectNode(id) {
  selected = id;
  highlightNode(id);
  $('#inspector').innerHTML = mapInfo();
}
// Starring reorders the cards. They glide to their new places and the new seal is pressed on.
function togglePin(id) {
  const settle = motionNow()!=='still' && typeof Element.prototype.animate==='function';
  const before = new Map(settle ? $$('.shortcut').slice(0,60).map(el=>[el.dataset.card,el.getBoundingClientRect()]) : []);
  const held = document.activeElement?.dataset?.pin===id;
  if (pins.has(id)) pins.delete(id);
  else pins.add(id);
  if (editor==='extension') {
    persistPins();
  } else if (!remember('pins',[...pins])) toast('浏览器限制了本地存储，星标仅本次有效');
  render();
  for (const el of before.size ? $$('.shortcut') : []) {
    const from = before.get(el.dataset.card), to = el.getBoundingClientRect();
    if (from && (from.left!==to.left || from.top!==to.top)) {
      el.animate([{transform:`translate(${from.left-to.left}px,${from.top-to.top}px)`},{transform:'none'}],
        {duration:460,easing:'cubic-bezier(.2,.75,.2,1)'});
    }
  }
  const star = $$('#view [data-pin]').find(el=>el.dataset.pin===id);
  if (star && pins.has(id)) star.classList.add('stamp');
  if (star && held) star.focus({preventScroll:true});
}
$('#query').addEventListener('input',ev=>{
  query=normalized(ev.target.value.trim());
  selected='';
  render();
});
document.addEventListener('click',ev=>{
  const btn = ev.target.closest('button,[data-node],[data-pair],[data-device],[data-service],[data-path]');
  if (!btn) return;
  const d = btn.dataset;
  if (btn.id==='export') return exportDiagram();
  if (btn.id==='tune') return openStudio();
  if (btn.id==='seal') return nextVerse();
  if (btn.id==='about' || 'about' in d) return showDetail('about');
  if ('close' in d) return $('#detail').close();
  if ('copy' in d) return copyText(btn);
  if (d.page) return navigate(d.page);
  if (d.path) { pathId=d.path; return navigate('paths',true); }
  if (d.locate) { selected=d.locate; return navigate('network',true); }
  if (d.device) return showDetail('device',d.device);
  if (d.service) return showDetail('service',d.service);
  if (d.pair) return showDetail('pair',d.pair);
  if ('clear' in d) return selectNode('');
  if (d.node) return selectNode(selected===d.node?'':d.node);
  if (d.pin) return togglePin(d.pin);
  if (d.scope) { scope=d.scope; entering=true; render(); }
});
document.addEventListener('change',ev=>{
  if (ev.target.id==='probe') {
    hideProbe=ev.target.checked;
    remember('hide-probe',hideProbe);
    render();
  }
});
document.addEventListener('keydown',ev=>{
  if (ev.altKey || ev.ctrlKey || ev.metaKey || ev.isComposing || $('#detail').open || $('#studio').open) return;
  const field = $('#query');
  if (ev.key==='/' && ev.target!==field) {
    ev.preventDefault();
    field.focus();
  } else if (ev.key==='Escape') {
    query=field.value=selected='';
    field.blur();
    render();
  } else if (ev.target===field && (ev.key==='ArrowDown' || (ev.key==='Enter' && query))) {
    const first = $('#view .launch,#view .item-head,#graph [role=button]:not(.filtered):not(.wire)');
    if (!first) return;
    // A native Enter keypress would also activate the newly focused dialog button.
    ev.preventDefault();
    if (ev.key==='ArrowDown') first.focus();
    else first.dispatchEvent(new MouseEvent('click',{bubbles:true}));
  } else if ((ev.key==='Enter'||ev.key===' ') && ev.target.matches('#graph [role=button]')) {
    ev.preventDefault();
    ev.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));
  } else if (ev.key.length===1 && ev.key!==' ' && !ev.target.closest('input,select,textarea,[contenteditable]')) {
    // Typing anywhere starts a search. The character lands in the field that now has focus.
    field.focus();
  }
});
for (const type of ['pointerover','pointerout','focusin','focusout']) {
  $('#view').addEventListener(type,ev=>{
    const n = ev.target.closest('[data-node]');
    if (!n || n.contains(ev.relatedTarget)) return;
    highlightNode(type==='pointerover'||type==='focusin'?n.dataset.node:selected);
  });
}
window.addEventListener('hashchange',()=>navigate(location.hash.slice(1)));
document.addEventListener('visibilitychange',()=>{
  // A background tab keeps no timers and holds every animation where it stands.
  document.documentElement.classList.toggle('asleep',document.hidden);
  runAlmanac();
  syncArtwork();
});
let width = $('.shell').clientWidth, resizeFrame;
new ResizeObserver(()=>{
  const next = $('.shell').clientWidth;
  if (next===width) return;
  width=next;
  // A new diagram can change the shell's height as a scrollbar appears.
  // Defer that write until the observer has finished measuring this frame.
  if (mapPages.includes(page) && !resizeFrame) resizeFrame=requestAnimationFrame(()=>{
    resizeFrame=0;
    if (mapPages.includes(page)) render();
  });
}).observe($('.shell'));
$('#magnifier').innerHTML=icon('search');
$('[data-close]').innerHTML=icon('close');
$('#tune').innerHTML=icon('brush')+'<span>外观</span>';
const hash = location.hash.slice(1);
page = available(hash)?hash:'home';
document.body.toggleAttribute('data-live',live);
document.body.dataset.view = page==='home' ? 'home' : 'sub';
startLook();
render();
if (live) startLive();
else if (editor) startEditor();
else {
  const label = site.demo ? '示例网络' : sample ? '离线快照' : '本地配置';
  paint('#sync', `<button class="status" data-about><span class="dot"></span>${label}</button>`);
  $('#context').textContent = [label, sample && utc(sample.sampledAt), site.demo && '入口仅供预览'].filter(Boolean).join(' · ');
  const missing = Object.values(sample?.sources||{}).filter(v=>!v).length - (sample?.pending?.length||0);
  if (missing>0) {
    $('#notice').textContent = missing+' 个观测点未返回数据。';
    $('#notice').hidden = false;
  }
}
