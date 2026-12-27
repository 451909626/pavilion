// The poetry edition keeps preferences separate from the classic moving scroll.
const gardenKey = storagePrefix + 'garden:v1';
const landscapes = {
  bamboo:   {name:'竹影', level:46, property:'shadow'},
  pavilion: {name:'远亭', level:64, property:'bank'},
  stream:   {name:'曲水', level:84, property:'stream'},
};
const gardenChoices = {
  placement:{side:'竖排', below:'横排'},
  frequency:{refresh:'每次刷新', hourly:'按小时', daily:'每天'},
  clock:{h24:'24 小时', h12:'12 小时', off:'隐藏'},
  tone:{auto:'跟随系统', day:'浅色', night:'深色'},
};
function gardenLook(value) {
  const next = {layers:{}, levels:{}, showPoem:typeof value?.showPoem === 'boolean' ? value.showPoem : value?.placement !== 'off',
    font:familyName(value?.font), hours:Number.isInteger(value?.hours) && value.hours >= 1 && value.hours <= 24 ? value.hours : 1};
  // Upgrade the five old presets in place. The original mixed scene scaled the bamboo and
  // shore separately, so preserve their actual opacity rather than applying its slider twice.
  const preset = value?.background;
  const levelOf = (id,fallback) => {
    const n = value?.levels?.[id];
    return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : fallback;
  };
  for (const [id,scene] of Object.entries(landscapes)) {
    const on = value?.layers?.[id];
    const initial = id !== 'stream';
    next.layers[id] = typeof on === 'boolean' ? on : ['bamboo','pavilion','stream','plain'].includes(preset) ? preset === id : initial;
    next.levels[id] = preset === 'mix' && initial ? Math.round(levelOf('mix',68) * (id === 'bamboo' ? .68 : .94))
      : levelOf(id,scene.level);
  }
  for (const [key,choices] of Object.entries(gardenChoices)) {
    const v = value?.[key];
    next[key] = typeof v === 'string' && has(choices,v) ? v : key === 'frequency' ? 'daily' : Object.keys(choices)[0];
  }
  return next;
}
function storedGarden() {
  try { return JSON.parse(localStorage.getItem(gardenKey)); } catch { return null; }
}
let look = gardenLook(storedGarden() || boot.appearance?.garden || boot.look);
const darkMode = matchMedia('(prefers-color-scheme: dark)');
const motionNow = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'still' : 'gentle';
function tintGarden() {
  const scene = $('#scene');
  for (const [id,art] of Object.entries(landscapes)) {
    const enabled = look.layers[id], level = look.levels[id];
    scene.style.setProperty('--' + art.property, String(enabled ? level / 100 : 0));
    const toggle = $('#studio [data-layer="' + id + '"]');
    if (!toggle) continue;
    toggle.setAttribute('aria-checked',String(enabled));
    const slider = $('#strength-' + id), reset = $('#restore-' + id);
    slider.disabled = reset.disabled = !enabled;
    slider.value = String(level);
    slider.setAttribute('aria-valuetext', level + '%');
    slider.style.setProperty('--fill', String(level / 100));
    reset.firstElementChild.textContent = level + '%';
  }
}
// The card hangs just under the launcher button and grows toward the middle of the window. It is a
// fixed layer, so the page beneath never moves, and it keeps a margin when the window is tight.
function dockStudio() {
  const panel = $('#studio');
  if (!panel.open) return;
  const {clientWidth:vw, clientHeight:vh} = document.documentElement;
  const edge = parseFloat(getComputedStyle(panel).getPropertyValue('--edge')) || 12, gap = 8;
  const seen = $('#tune').getBoundingClientRect();
  // Without a visible button the card settles in the top corner where the button lives.
  const b = seen.width ? seen : new DOMRect(vw - edge, edge - gap, 0, 0);
  const width = panel.offsetWidth, fit = (n,low,high) => Math.max(low,Math.min(high,n));
  const onRight = b.left + b.width / 2 > vw / 2;
  const left = Math.round(fit(onRight ? b.right - width : b.left, edge, Math.max(edge,vw - edge - width)));
  // Keep the button reachable even in a short landscape window. Only the body of the card scrolls.
  const top = Math.round(fit(b.bottom + gap, edge, vh - edge - 136));
  const set = (name,value) => panel.style.setProperty(name,value + 'px');
  set('--dock-x',left);
  set('--dock-y',top);
  set('--dock-room',Math.max(0,vh - top - edge));
  // The unfolding starts at the centre of the button.
  set('--from-x',Math.round(fit(b.left + b.width / 2 - left,0,width)));
  set('--from-y',Math.round(fit(b.top + b.height / 2 - top,-48,0)));
  // The corner that touches the button is drawn tighter, only while the two really line up.
  const joined = seen.width > 0 && Math.abs(top - b.bottom - gap) < 1
    && Math.abs(onRight ? left + width - b.right : left - b.left) < 1;
  if (joined) panel.dataset.dock = onRight ? 'right' : 'left';
  else delete panel.dataset.dock;
  $('.g-sample').style.setProperty('width',left + 'px');
  dockFontPicker();
}
// A small, inert preview in the space to the left keeps the clock and poem readable. Leave the
// actual launchers in the document flow so opening the dialog never moves the page or its scrollbar.
function studioSample(panel) {
  const sample = document.createElement('div');
  sample.className = 'g-sample';
  sample.setAttribute('aria-hidden','true');
  sample.inert = true;
  sample.innerHTML = '<div class="g-time"></div><div class="g-lines"></div>';
  panel.after(sample);
  const sync = () => {
    const copy = source => Array.from(source.children,el => el.cloneNode(true));
    sample.firstElementChild.replaceChildren(...copy($('#almanac')));
    sample.lastElementChild.replaceChildren(...copy($('#read-poem')));
  };
  const changes = new MutationObserver(sync);
  new MutationObserver(() => {
    changes.disconnect();
    if (!panel.open) return;
    for (const el of [$('#almanac'),$('#read-poem')]) changes.observe(el,{childList:true,subtree:true});
    sync();
  }).observe(panel,{attributes:true,attributeFilter:['open']});
}
// The card unfolds out of the button and folds back into it. Each run starts from what is on screen,
// so a second click or Escape turns it around mid-way without a jump. State: shut, opening, open, closing.
const fold = {state:'shut', runs:[], turn:0};
function restStudio(state = 'shut') {
  fold.turn++;
  for (const run of fold.runs.splice(0)) run.cancel();
  fold.state = state;
  $('#tune').setAttribute('aria-expanded',String(state === 'opening' || state === 'open'));
}
function foldStudio(opening, fresh) {
  const panel = $('#studio');
  if (motionNow() === 'still') {
    restStudio(opening ? 'open' : 'shut');
    if (!opening) panel.close();
    return;
  }
  const parts = [panel.querySelector('.g-head'), ...panel.querySelector('.studio-body').children];
  const now = [panel,...parts].map(el => {
    const {opacity,transform} = getComputedStyle(el);
    return {opacity,transform};
  });
  restStudio(opening ? 'opening' : 'closing');
  const run = (el,from,to,timing) => fold.runs.push(el.animate([from,to],{fill:'both',...timing}));
  if (opening) {
    run(panel,{opacity:fresh ? 0 : now[0].opacity},{opacity:1},{duration:150, easing:'ease-out'});
    run(panel,{transform:fresh ? 'scale(.92,.82)' : now[0].transform},{transform:'none'},
      {duration:280, easing:'cubic-bezier(.2,.85,.25,1)'});
    parts.forEach((el,i) => run(el,fresh ? {opacity:0, transform:'translateY(-6px)'} : now[i + 1],{opacity:1, transform:'none'},
      {duration:190, delay:30 + i * 20, easing:'cubic-bezier(.2,.8,.3,1)'}));
  } else {
    parts.forEach((el,i) => run(el,now[i + 1],{opacity:0, transform:'translateY(-3px)'},{duration:90, easing:'ease-in'}));
    run(panel,{transform:now[0].transform},{transform:'scale(.96,.9)'},{duration:170, easing:'cubic-bezier(.4,0,1,1)'});
    run(panel,{opacity:now[0].opacity},{opacity:0},{duration:110, delay:60});
  }
  const turn = fold.turn;
  Promise.all(fold.runs.map(one => one.finished)).then(() => {
    if (turn !== fold.turn) return;
    // Once open, the card rests on its plain styles again. Once folded, the dialog really closes.
    if (opening) { restStudio('open'); dockFontPicker(); }
    else { restStudio(); panel.close(); }
  },() => {});
}
function shutStudio(instant) {
  const panel = $('#studio');
  if (!panel.open) return;
  closeFontPicker(false);
  if (instant) { restStudio(); panel.close(); }
  else if (fold.state !== 'closing') foldStudio(false);
}
function applyLook() {
  const root = document.documentElement;
  root.dataset.tone = look.tone === 'auto' ? (darkMode.matches ? 'night' : 'day') : look.tone;
  root.dataset.placement = look.showPoem ? look.placement : 'off';
  root.dataset.clock = look.clock;
  applyPoemFont();
  tintGarden();
  drawAlmanac();
  for (const b of $$('#studio [data-setting]')) {
    b.setAttribute('aria-pressed',String(look[b.dataset.setting] === b.dataset.value));
  }
  if ($('#show-poem')) {
    $('#show-poem').setAttribute('aria-checked',String(look.showPoem));
    if (!look.showPoem) closeFontPicker(false);
    $('#verse-settings').disabled = !look.showPoem;
    // The interval takes the hourly button's exact place. Keep keyboard focus in that slot.
    const hourly = look.frequency === 'hourly';
    const button = $('#studio [data-value=hourly]'), hours = $('#hours');
    const transfer = document.activeElement === (hourly ? button : hours);
    hours.value = String(look.hours);
    button.hidden = hourly;
    $('#hour-step').hidden = !hourly;
    if (transfer) (hourly ? hours : button).focus({preventScroll:true});
  }
  syncPoem();
}
function keepGarden() {
  try { localStorage.setItem(gardenKey,JSON.stringify(look)); }
  catch { /* Preferences still work in this tab. */ }
}
function chooseGarden(value) {
  look = gardenLook(value);
  applyLook();
}
function saveGarden(changes) {
  chooseGarden({...look,...changes});
  keepGarden();
}
function importLook(value) {
  saveGarden({...value, layers:{...look.layers,...value.layers}, levels:{...look.levels,...value.levels}});
}
// Each rail is one dashed line whose gap sits under its knob, so the styles can slide knob and gap together.
const tuneGlyph = `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
  <path d="M3 6.5H17" stroke-dasharray="6.5 4 14"/><path d="M3 13.5H17" stroke-dasharray="3.5 4 14"/>
  <circle cx="11.5" cy="6.5" r="2"/><circle cx="8.5" cy="13.5" r="2"/></svg>`;
function gardenMenu() {
  const hours = Array.from({length:24},(_,i)=>`<option value="${i+1}">${i ? '每'+(i+1)+'小时' : '每小时'}</option>`).join('');
  const choice = (key,id,name) => {
    const button = `<button type="button" data-setting="${key}" data-value="${id}">${name}</button>`;
    if (id !== 'hourly') return button;
    return `<div class="g-hour">${button}<span id="hour-step" hidden>
      <select id="hours" aria-label="换诗间隔" title="换诗间隔">${hours}</select>
    </span></div>`;
  };
  const choices = (key,label) =>
    `<div class="g-row"><span class="g-label">${label}</span><div class="g-seg" role="group" aria-label="${label}">
      ${Object.entries(gardenChoices[key]).map(([id,name])=>choice(key,id,name)).join('')}
    </div></div>`;
  const scenes = Object.entries(landscapes).map(([id,{name}]) =>
    `<div class="g-land">
      <button type="button" role="switch" data-layer="${id}" aria-label="${name}" aria-controls="strength-${id}">
        <span class="g-thumb" aria-hidden="true"></span><span class="g-name">${name}<i class="g-knob"></i></span>
      </button>
      <div class="g-range">
        <input id="strength-${id}" data-strength="${id}" type="range" min="0" max="100" step="1" aria-label="${name}浓淡">
        <button id="restore-${id}" type="button" data-restore="${id}" title="还原${name}浓淡" aria-label="还原${name}浓淡">
          <span></span>${icon('undo')}</button>
      </div></div>`).join('');
  return `<div class="studio-sheet">
    <div class="g-head"><h2 id="studio-title">${tuneGlyph}外观</h2>
      <button type="button" class="g-quiet" data-reset>${icon('undo')}还原默认</button>
      <button type="button" id="data-notes" aria-label="数据说明" title="数据说明">${icon('info')}</button>
      <button type="button" data-shut aria-label="关闭外观设置" autofocus>${icon('close')}</button></div>
    <div class="studio-body">
      <section class="g-zone g-scene"><h3>景致</h3>
        <div class="g-scenes" role="group" aria-label="景致">${scenes}</div>
      </section>
      <section class="g-zone g-verse">
        <div class="g-heading"><h3>诗词</h3>
          <button type="button" id="show-poem" role="switch" aria-label="显示诗词" aria-controls="verse-settings"><i class="g-knob"></i></button>
        </div>
        <fieldset id="verse-settings" class="g-rows" aria-label="诗词设置">
          ${choices('placement','排版')}
          ${fontControls()}
          ${choices('frequency','换诗')}
        </fieldset>
      </section>
      <section class="g-show" aria-label="显示">${choices('clock','时钟')}${choices('tone','明暗')}</section>
    </div></div>${fontPicker()}`;
}
function openStudio() {
  const panel = $('#studio');
  if (!panel.firstChild) panel.innerHTML = gardenMenu();
  if (!panel.open) closeFontPicker(false);
  applyLook();
  const fresh = !panel.open;
  if (fresh) {
    restStudio();
    // A change to the preview can add or remove a page scrollbar on short screens.
    panel.toggleAttribute('data-gutter',innerWidth > document.documentElement.clientWidth);
    panel.showModal();
    panel.querySelector('.studio-body').scrollTop = 0;
  }
  dockStudio();
  // Asked for again while it folds away, the card turns around from where it is.
  if (fresh || fold.state === 'closing') foldStudio(true,fresh);
}
function startLook() {
  const desk = document.createElement('div');
  desk.id = 'desk';
  $('main').append(desk);
  desk.append($('.toolbar'),$('#view'));
  $('#scene').innerHTML = '<i class="bamboo"></i><i class="stream"></i><i class="bank"></i>';
  $('.brand').innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.6">
    <path d="M3.2 11.2C7 10.6 10.2 8 12 4.2c1.8 3.8 5 6.4 8.8 7M7.6 12.6V19M16.4 12.6V19"/><path d="M5 19.5h14" stroke="#0fa396"/></svg>兰亭`;
  $('#tune').innerHTML = tuneGlyph;
  $('#tune').title = '背景与诗词';
  $('#tune').setAttribute('aria-label','背景与诗词');
  $('#tune').setAttribute('aria-expanded','false');
  const panel = $('#studio');
  studioSample(panel);
  initFontPicker(panel);
  // While dragging keep only the active rail visible over the artwork.
  const peek = slider => {
    panel.toggleAttribute('data-peek',Boolean(slider));
    panel.querySelector('.g-range.active')?.classList.remove('active');
    slider?.closest('.g-range').classList.add('active');
  };
  let heldInside = false;
  panel.addEventListener('pointerdown',event => {
    heldInside = event.target !== panel;
    if (event.target.matches('[data-strength]:enabled')) peek(event.target);
  });
  for (const type of ['pointerup','pointercancel','blur']) addEventListener(type,() => peek());
  panel.addEventListener('change',event => {
    peek();
    if (event.target.id === 'hours') saveGarden({hours:Number(event.target.value)});
  });
  panel.addEventListener('click',event => {
    // A drag that starts on a control and ends outside is not a request to close.
    const dragged = heldInside;
    heldInside = false;
    const b = event.target.closest('button');
    if (!b) {
      if (event.target !== panel || dragged) return;
      const r = $('#tune').getBoundingClientRect(), x = event.clientX, y = event.clientY;
      const onTune = x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
      if (fold.state === 'closing' && onTune) openStudio();
      else shutStudio();
      return;
    }
    const d = b.dataset;
    if ('shut' in d) return shutStudio();
    if (b.id === 'data-notes') {
      shutStudio(true);
      return showDetail('about');
    }
    if (d.layer) saveGarden({layers:{...look.layers,[d.layer]:!look.layers[d.layer]}});
    else if (d.restore) saveGarden({levels:{...look.levels,[d.restore]:landscapes[d.restore].level}});
    else if (b.id === 'show-poem') saveGarden({showPoem:!look.showPoem});
    else if (d.setting) saveGarden({[d.setting]:d.value});
    else if ('reset' in d) {
      closeFontPicker(false);
      chooseGarden(null);
      keepGarden();
    }
  });
  panel.addEventListener('input',event => {
    const name = event.target.dataset.strength;
    if (!name) return;
    look.levels[name] = event.target.valueAsNumber;
    tintGarden();
    keepGarden();
  });
  // Escape folds the card away. A second Escape while it folds closes it at once.
  panel.addEventListener('cancel',event => {
    if (closeFontPicker()) { event.preventDefault(); return; }
    if (fold.state === 'closing') return;
    event.preventDefault();
    shutStudio();
  });
  // The close event arrives late: by then the card may have been opened again.
  panel.addEventListener('close',() => { peek(); if (!panel.open) { restStudio(); closeFontPicker(false); } });
  addEventListener('resize',dockStudio);
  addEventListener('scroll',dockStudio,{passive:true});
  $('#controls').addEventListener('change', event => {
    if (event.target.id !== 'scope-filter') return;
    scope = event.target.value;
    render();
    $('#scope-filter').focus({preventScroll:true});
  });
  $('#detail').addEventListener('click', event => {
    const id = event.target.closest('[data-detail-pin]')?.dataset.detailPin;
    if (id && services.has(id)) {
      togglePin(id);
      showDetail('service',id);
      $('[data-detail-pin]').focus({preventScroll:true});
    }
  });
  darkMode.addEventListener('change', applyLook);
  addEventListener('storage', event => {
    if (event.key === gardenKey) chooseGarden(storedGarden());
  });
  startPoem();
  applyLook();
  runAlmanac();
}
