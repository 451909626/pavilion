// Appearance is a preference of this browser. A saved personal page carries it as its default.
const lookKey = storagePrefix + 'look';
const lookDefaults = {tone:'auto', season:'auto', ink:'bamboo', canvas:'m', motion:'gentle', clock:'h24', density:'airy',
  cups:true, birds:true, fall:true, mist:true, shade:true, parallax:true, ripple:true,
  shichen:true, calendar:true, verse:true, grain:60};
const lookGroups = [
  ['天时', [
    ['tone','时辰',[['auto','随系统'],['clock','随时辰'],['dawn','晨'],['day','昼'],['dusk','暮'],['night','夜']]],
    ['season','节令',[['auto','随节气'],['spring','春'],['summer','夏'],['autumn','秋'],['winter','冬']]],
    ['ink','墨色',[['bamboo','竹青'],['indigo','黛蓝'],['ochre','赭石'],['rouge','胭脂'],['soot','玄墨']]],
  ]],
  ['景致', [
    ['canvas','画幅',[['off','素笺'],['s','小品'],['m','中幅'],['l','长卷']]],
    ['motion','动态',[['still','静'],['gentle','缓'],['lively','畅']]],
    ['flags','景物',[['cups','流觞'],['birds','飞鸟'],['fall','飘落'],['mist','烟岚'],['shade','竹影'],['parallax','视差'],['ripple','涟漪']]],
  ]],
  ['案头', [
    ['clock','时钟',[['h24','24 小时'],['h12','12 小时'],['off','不显示']]],
    ['flags','题记',[['shichen','时辰'],['calendar','农历节气'],['verse','题字']]],
    ['density','密度',[['airy','疏朗'],['compact','紧凑']]],
  ]],
];
const lookSets = Object.fromEntries(lookGroups.flatMap(([, rows]) => rows).filter(([key]) => key !== 'flags')
  .map(([key,, options]) => [key, options.map(([value]) => value)]));
const lookFlags = Object.keys(lookDefaults).filter(key => lookDefaults[key] === true);
function cleanLook(raw) {
  const out = {...lookDefaults};
  if (!raw || typeof raw !== 'object') return out;
  for (const [key, values] of Object.entries(lookSets)) if (values.includes(raw[key])) out[key] = raw[key];
  for (const key of lookFlags) if (typeof raw[key] === 'boolean') out[key] = raw[key];
  if (Number.isFinite(raw.grain)) out.grain = Math.max(0, Math.min(100, Math.round(raw.grain)));
  return out;
}
function storedLook() {
  try { return JSON.parse(localStorage.getItem(lookKey)); } catch { return null; }
}
let look = cleanLook({...(boot.appearance?.scroll || boot.look), ...storedLook()});
let lookKept = true;
const calmMedia = matchMedia('(prefers-reduced-motion: reduce)'), darkMedia = matchMedia('(prefers-color-scheme: dark)');
const motionNow = () => calmMedia.matches ? 'still' : look.motion;
const toneNow = () => look.tone === 'auto' ? (darkMedia.matches ? 'night' : 'day') : look.tone === 'clock' ? today.phase : look.tone;
function applyLook() {
  const root = document.documentElement, set = root.dataset;
  set.tone = toneNow();
  set.season = look.season === 'auto' ? today.season : look.season;
  set.ink = look.ink;
  set.canvas = look.canvas;
  set.motion = motionNow();
  set.density = look.density;
  set.clock = look.clock;
  set.off = lookFlags.filter(key => !look[key]).join(' ');
  root.style.setProperty('--grain', look.grain / 100);
  syncScene();
  drawAlmanac();
  if (!$('#verse').firstChild) drawVerse(false);
}
function setLook(key, value) {
  importLook({[key]:value});
}
function importLook(changes) {
  look = cleanLook({...look, ...changes});
  try { localStorage.setItem(lookKey, JSON.stringify(look)); lookKept = true; } catch { lookKept = false; }
  applyLook();
  syncStudio();
}
function studioMarkup() {
  const option = ([key, label, options], index) => `<div class="opt"><span class="opt-name" id="opt-${index}">${label}</span>
    <div class="choice" role="group" aria-labelledby="opt-${index}">${options.map(([value, name]) => key === 'flags'
      ? `<button type="button" class="flag" data-flip="${value}" aria-pressed="false">${icon('check')}${name}</button>`
      : `<button type="button" data-look="${key}" data-value="${value}" aria-pressed="false">${
          key === 'tone' || key === 'ink' ? `<i class="dab ${key}-${value}"></i>` : ''}${name}</button>`).join('')}</div></div>`;
  let index = 0;
  return `<div class="studio-sheet">
    <div class="studio-head"><div><h2 id="studio-title">外观与动态</h2><p>一觞一咏，随心布景。</p></div>
      <button type="button" data-shut aria-label="关闭外观设置">${icon('close')}</button></div>
    <div class="studio-body">${lookGroups.map(([title, rows]) => `<section><h3>${title}</h3>${rows.map(r => option(r, index++)).join('')}</section>`).join('')}
      <div class="opt"><label class="opt-name" for="grain">纸纹</label>
        <div class="choice slide"><input id="grain" type="range" min="0" max="100" step="5"><output id="grain-out" for="grain"></output></div></div>
      <p id="studio-calm" class="studio-note" hidden>系统已开启“减少动态效果”，画面保持静止。</p>
    </div>
    <div class="studio-foot"><button type="button" class="secondary" data-reset>${icon('undo')}还原默认</button>
      <span id="studio-kept" class="studio-note"></span></div></div>`;
}
function syncStudio() {
  const sheet = $('#studio');
  if (!sheet.firstChild) return;
  for (const button of sheet.querySelectorAll('[data-look]')) button.setAttribute('aria-pressed', String(look[button.dataset.look] === button.dataset.value));
  for (const button of sheet.querySelectorAll('[data-flip]')) button.setAttribute('aria-pressed', String(look[button.dataset.flip]));
  const calm = calmMedia.matches;
  for (const button of sheet.querySelectorAll('[data-look=motion],[data-flip=cups],[data-flip=birds],[data-flip=fall],[data-flip=parallax],[data-flip=ripple]')) button.disabled = calm;
  $('#studio-calm').hidden = !calm;
  $('#grain').value = look.grain;
  $('#grain-out').textContent = look.grain ? look.grain + '%' : '无';
  $('#studio-kept').textContent = !lookKept ? '浏览器限制本地存储，外观仅本次有效。'
    : editor === 'portable' ? '保存在此浏览器，并随“另存个人主页”一同带走。' : '只保存在此浏览器。';
}
function openStudio() {
  const sheet = $('#studio');
  if (!sheet.firstChild) sheet.innerHTML = studioMarkup();
  syncStudio();
  if (!sheet.open) sheet.showModal();
}
function startLook() {
  const sheet = $('#studio');
  sheet.addEventListener('click', ev => {
    const button = ev.target.closest('button');
    if (!button) {
      if (ev.target === sheet) sheet.close();
      return;
    }
    const d = button.dataset;
    if ('shut' in d) sheet.close();
    else if (d.look) setLook(d.look, d.value);
    else if (d.flip) setLook(d.flip, !look[d.flip]);
    else if ('reset' in d) {
      look = {...lookDefaults};
      setLook('tone', look.tone);
      toast('已还原默认外观');
    }
  });
  sheet.addEventListener('input', ev => {
    if (ev.target.id === 'grain') setLook('grain', Number(ev.target.value));
  });
  const follow = () => { applyLook(); syncStudio(); };
  calmMedia.addEventListener?.('change', follow);
  darkMedia.addEventListener?.('change', follow);
  // Another tab changed the appearance. Follow it without writing back.
  addEventListener('storage', ev => {
    if (ev.key !== lookKey || !ev.newValue) return;
    try { look = cleanLook(JSON.parse(ev.newValue)); } catch { return; }
    follow();
  });
  applyLook();
  runAlmanac();
}
