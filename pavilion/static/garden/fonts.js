// A local family is a single quoted CSS name. No font files, URLs or font lists in preferences.
function familyName(raw) {
  const name = typeof raw === 'string' ? raw.trim() : '';
  return [...name].length <= 120 && !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(name) ? name : '';
}
const defaultPoemFont = '霞鹜文楷';
function applyPoemFont() {
  const root = document.documentElement;
  root.dataset.script = look.font ? 'local' : 'wenkai';
  if (look.font) root.style.setProperty('--local-face',JSON.stringify(look.font));
  else root.style.removeProperty('--local-face');
  const open = $('#local-font');
  if (!open) return;
  $('#font-value').textContent = open.title = look.font || defaultPoemFont;
}
function fontControls() {
  return `<div class="g-row"><span class="g-label" id="font-label">字体</span>
    <button type="button" id="local-font" aria-haspopup="listbox" aria-expanded="false"
      aria-labelledby="font-label font-value" aria-controls="font-list"><span id="font-value"></span></button>
  </div>`;
}
function fontPicker() {
  return `<div id="font-picker" popover="manual" hidden>
    <div class="g-find">${icon('search')}<input type="text" id="font-name" aria-label="字体名称"
      role="combobox" aria-autocomplete="list" aria-controls="font-list" aria-expanded="true"
      autocomplete="off" spellcheck="false" maxlength="120" placeholder="搜索本机字体">
      <button type="button" id="font-use" hidden>使用</button></div>
    <div id="font-list" role="listbox" aria-label="诗词字体"></div>
    <div id="font-empty" role="status" hidden>未找到匹配的字体</div>
    <button type="button" id="font-load" hidden>读取本机字体</button>
  </div>`;
}
let fontTurn = 0, fontNames = [];
// A top-layer list can extend beyond the settings card without moving it or scrolling the page.
// In browsers without popovers keep the list inside the dialog, outside its scrolling body.
function dockFontPicker() {
  const box = $('#font-picker');
  if (!box || box.hidden) return;
  const panel = $('#studio'), anchor = $('#local-font').getBoundingClientRect();
  const scroller = panel.querySelector('.studio-body').getBoundingClientRect();
  if (anchor.bottom <= scroller.top || anchor.top >= scroller.bottom) return closeFontPicker(false);
  const v = window.visualViewport;
  const bounds = box.showPopover ? {left:v?.offsetLeft || 0,top:v?.offsetTop || 0,
    width:v?.width || innerWidth,height:v?.height || innerHeight} : panel.getBoundingClientRect();
  const gap = 6, pad = 10;
  const above = anchor.top - bounds.top - gap - pad;
  const below = bounds.top + bounds.height - anchor.bottom - gap - pad;
  const up = below < 184 && above > below;
  const width = Math.min(bounds.width - pad*2,anchor.width);
  const left = Math.max(bounds.left + pad,Math.min(anchor.right - width,bounds.left + bounds.width - width - pad));
  const top = up ? anchor.top - gap : anchor.bottom + gap;
  const set = (key,n) => box.style.setProperty(key,Math.round(n) + 'px');
  box.toggleAttribute('data-up',up);
  set('width',width);
  set('left',left - (box.showPopover ? 0 : bounds.left));
  set('top',top - (box.showPopover ? 0 : bounds.top));
  set('max-height',Math.min(294,Math.max(0,up ? above : below)));
}
function closeFontPicker(focus = true) {
  const picker = $('#font-picker');
  if (!picker || picker.hidden) return false;
  fontTurn++;
  picker.hidePopover?.();
  picker.hidden = true;
  fontNames = [];
  $('#font-load').hidden = true;
  $('#font-list').replaceChildren();
  $('#font-list').removeAttribute('aria-busy');
  $('#font-name').removeAttribute('aria-activedescendant');
  $('#font-name').value = '';
  $('#font-name').setCustomValidity('');
  $('#local-font').setAttribute('aria-expanded','false');
  if (focus && $('#studio').open) $('#local-font').focus({preventScroll:true});
  return true;
}
function initFontPicker(panel) {
  function highlight(option) {
    const list = $('#font-list'), input = $('#font-name');
    list.querySelector('[data-active]')?.removeAttribute('data-active');
    if (!option) return input.removeAttribute('aria-activedescendant');
    option.setAttribute('data-active','');
    input.setAttribute('aria-activedescendant',option.id);
    const rect = option.getBoundingClientRect(), frame = list.getBoundingClientRect();
    if (rect.bottom > frame.bottom) list.scrollTop += rect.bottom - frame.bottom;
    else if (rect.top < frame.top) list.scrollTop -= frame.top - rect.top;
  }
  function filter() {
    const input = $('#font-name'), list = $('#font-list'), query = input.value.trim().toLocaleLowerCase();
    input.setCustomValidity('');
    // Keep the default and the current selection available even without font access.
    const choices = look.font ? ['',look.font,...fontNames] : ['',...fontNames];
    const matches = choices.filter(f => (f || defaultPoemFont).toLocaleLowerCase().includes(query));
    list.replaceChildren(...matches.map((name,i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.id = name ? 'font-option-' + i : 'wenkai';
      b.setAttribute('role','option');
      b.textContent = b.title = name || defaultPoemFont;
      b.setAttribute('aria-selected',String(name === look.font));
      b.tabIndex = -1;
      return b;
    }));
    const busy = list.hasAttribute('aria-busy');
    input.placeholder = busy ? '正在读取字体…' : fontNames.length ? '搜索字体' : '输入本机字体名称';
    $('#font-use').hidden = fontNames.length > 0 || busy;
    $('#font-use').disabled = !query;
    $('#font-empty').hidden = !fontNames.length || matches.length > 0;
    list.scrollTop = 0;
    highlight(query ? list.firstElementChild : list.querySelector('[aria-selected=true]'));
  }
  async function open(keyboard) {
    const turn = ++fontTurn, box = $('#font-picker'), input = $('#font-name'), list = $('#font-list');
    const canList = typeof window.queryLocalFonts === 'function';
    // A keyboard or assistive click may reach a partially scrolled row on short screens.
    const trigger = $('#local-font'), scroller = panel.querySelector('.studio-body');
    const row = trigger.getBoundingClientRect(), viewport = scroller.getBoundingClientRect();
    if (row.top < viewport.top) scroller.scrollTop += row.top - viewport.top;
    else if (row.bottom > viewport.bottom) scroller.scrollTop += row.bottom - viewport.bottom;
    if (canList) list.setAttribute('aria-busy','true');
    trigger.setAttribute('aria-expanded','true');
    box.hidden = false;
    box.showPopover?.();
    dockFontPicker();
    if (box.hidden) return;
    filter();
    // On touch screens leave room for the list until the user taps the search field.
    if (keyboard || !matchMedia('(pointer:coarse)').matches) input.focus({preventScroll:true});
    if (!canList) return;
    // Only ask for a new permission on the explicit "读取本机字体" action.
    let state = 'prompt';
    try { state = (await navigator.permissions.query({name:'local-fonts'})).state; } catch { /* Ask on demand. */ }
    if (turn !== fontTurn) return;
    if (state === 'granted') return readFonts(turn);
    $('#font-load').hidden = state !== 'prompt';
    list.removeAttribute('aria-busy');
    filter();
  }
  async function readFonts(turn) {
    const list = $('#font-list'), load = $('#font-load');
    if (document.activeElement === load) {
      const touch = matchMedia('(pointer:coarse)').matches && !load.matches(':focus-visible');
      $(touch ? '#local-font' : '#font-name').focus({preventScroll:true});
    }
    load.hidden = true;
    list.setAttribute('aria-busy','true');
    filter();
    try {
      const fonts = await window.queryLocalFonts();
      if (turn !== fontTurn) return;
      const names = new Map();
      for (const font of fonts) {
        const name = familyName(font.family);
        if (name && !name.startsWith('@') && !/^(霞鹜文楷|LXGW WenKai)$/i.test(name) &&
            name.toLocaleLowerCase() !== look.font.toLocaleLowerCase()) names.set(name.toLocaleLowerCase(), name);
      }
      fontNames = [...names.values()].sort(new Intl.Collator('zh-CN',{numeric:true}).compare);
    } catch { /* A family can still be specified by name when enumeration is unavailable. */ }
    if (turn !== fontTurn) return;
    list.removeAttribute('aria-busy');
    filter();
  }
  const use = name => {
    saveGarden({font:name === defaultPoemFont ? '' : name});
    closeFontPicker();
  };
  const submit = () => {
    const input = $('#font-name'), name = familyName(input.value);
    const active = $('#font-list [data-active]');
    if (active) return use(active.textContent);
    if (!name || fontNames.length || $('#font-list').hasAttribute('aria-busy')) return;
    // Test only the entered name, against two fallbacks. CJK glyph widths alone
    // often match even when the browser has substituted a different typeface.
    const ctx = document.createElement('canvas').getContext('2d');
    const metrics = (family,text) => {
      ctx.font = '32px ' + family;
      const m = ctx.measureText(text);
      return [m.width,m.actualBoundingBoxAscent,m.actualBoundingBoxDescent,m.actualBoundingBoxRight].join(',');
    };
    if (!ctx || ['兰亭春水','Wim 1368'].some(text=>['monospace','serif'].some(fallback=>
      metrics(JSON.stringify(name) + ',' + fallback, text) !== metrics(fallback,text)))) return use(name);
    input.setCustomValidity('未找到该字体');
    input.reportValidity();
  };
  const outside = event => {
    if (!event.target.closest('#local-font,#font-picker')) closeFontPicker(false);
  };
  panel.addEventListener('pointerdown',outside);
  panel.addEventListener('focusin',outside);
  panel.addEventListener('scroll',event => {
    if (event.target.matches('.studio-body')) dockFontPicker();
  },true);
  window.visualViewport?.addEventListener('resize',dockFontPicker);
  window.visualViewport?.addEventListener('scroll',dockFontPicker);
  panel.addEventListener('input',event => { if (event.target.id === 'font-name') filter(); });
  panel.addEventListener('click',event => {
    const b = event.target.closest('button');
    if (!b) return;
    if (b.id === 'local-font') {
      if (!closeFontPicker()) open(event.detail === 0);
    } else if (b.id === 'font-load') readFonts(fontTurn);
    else if (b.id === 'font-use') submit();
    else if (b.closest('#font-list')) use(b.textContent);
  });
  panel.addEventListener('keydown',event => {
    if (event.isComposing || !event.target.closest('#local-font,#font-picker')) return;
    if ($('#font-picker').hidden) {
      if (event.key === 'ArrowDown') { event.preventDefault(); open(true); }
      return;
    }
    if (event.key === 'Escape') { event.preventDefault(); closeFontPicker(); }
    if (event.key === 'Enter' && event.target.id === 'font-name') { event.preventDefault(); submit(); }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const list = $('#font-list'), active = list.querySelector('[data-active]');
      $('#font-name').focus({preventScroll:true});
      if (event.key === 'ArrowDown') highlight(active?.nextElementSibling || list.firstElementChild);
      else highlight(active?.previousElementSibling || list.lastElementChild);
    }
  });
}
