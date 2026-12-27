setTimeout(async () => {
  const one = s => document.querySelector(s);
  const all = s => [...document.querySelectorAll(s)];
  let checks = 0;
  const check = (value,msg) => { checks++; if (!value) failures.push(msg); };
  const press = selector => {
    const el = one(selector);
    if (!el) throw Error('missing '+selector);
    el.dispatchEvent(new MouseEvent('click',{bubbles:true}));
  };
  const key = (el,key) => el.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,key}));
  const find = text => {
    one('#query').value = text;
    one('#query').dispatchEvent(new Event('input',{bubbles:true}));
  };
  const layout = name => check(document.documentElement.scrollWidth<=innerWidth, 'width: '+name);
  const wait = () => new Promise(resolve=>setTimeout(resolve,20));
  const tab = async id => {
    location.hash = id;
    await wait();
    layout(id);
  };
  const {editor,poetry} = JSON.parse(one('#bootstrap').textContent);
  const report = () => {
    const out = document.createElement('output');
    out.id = 'qa';
    out.textContent = JSON.stringify({checks,errors:failures});
    document.body.append(out);
  };
  async function checkPoetry() {
    const root = document.documentElement;
    const choose = value=>press(`#studio [data-value="${value}"]`);
    const hide = setting=>press(`#studio [data-setting="${setting}"][data-value="off"]`);
    const selected = (setting,value) => {
      const active = all(`#studio [data-setting="${setting}"][aria-pressed="true"]`);
      return active.length===1 && active[0].dataset.value===value;
    };
    const nextPoem = () => press('#verse [data-new-poem]');
    const toggle = key => press(`#studio [data-layer="${key}"]`);
    const checked = key => one(`#studio [data-layer="${key}"]`).getAttribute('aria-checked')==='true';
    const strength = (key,n) => {
      const input = one('#strength-'+key);
      input.value = n;
      input.dispatchEvent(new Event('input',{bubbles:true}));
    };
    const saved = () => JSON.parse(localStorage.getItem('pavilion:garden:v1'));
    const opacity = name => Number(one('#scene').style.getPropertyValue('--'+name));
    const cacheKey = 'pavilion:shiquan:v2';
    const lock = async () => {
      if (navigator.locks) {
        // Browser-process promises can otherwise run past the virtual clock's deadline.
        const tick = setInterval(()=>{},5);
        try { await navigator.locks.request(cacheKey,()=>{}); }
        finally { clearInterval(tick); }
      }
      await wait();
    };
    const quote = () => one('#read-poem .quote')?.textContent || '';
    const empty = () => one('#verse').hidden && !one('#verse').offsetWidth && !quote() &&
      !one('#read-poem .credit') && !one('#read-poem').hasAttribute('aria-label') && !one('.reading');
    check(empty() && one('#tune') && one('#view').childElementCount,'no verse or layout slot before a response');
    const initial = {title:'山居秋暝',author:{name:'王维'},content:[
      '空山新雨后，天气晚来秋。','明月松间照，清泉石上流。','竹喧归浣女，莲动下渔舟。','随意春芳歇，王孙自可留。']};
    deliverPoem(initial);
    await lock();
    check(poemCalls.length===1 && calls.length===0,'one poem request on first visible home');
    check(quote()==='明月松间照清泉石上流' && one('#verse').offsetWidth,'show the matching couplet on success');
    check(getComputedStyle(one('#read-poem')).fontFamily.includes('LXGW WenKai'),'poetry font');
    check(root.dataset.placement==='side' && opacity('shadow')===.46 && opacity('bank')===.64 && !opacity('stream'),'initial composition');
    check(getComputedStyle(one('.upper')).writingMode === (innerWidth>=1100?'vertical-rl':'horizontal-tb'),'poetry orientation');
    const opener = one('#tune'), panel = one('#studio');
    opener.focus();
    const before = opener.getBoundingClientRect(), pageY = scrollY;
    press('#tune');
    check(panel.open && panel.contains(document.activeElement),'appearance takes focus');
    check(opener.getAttribute('aria-expanded')==='true','appearance trigger reflects open state');
    // Check the resting position, independent of the speed of the compositor in headless Chrome.
    const settle = async () => {
      const effects = [opener,panel].flatMap(el=>el.getAnimations({subtree:true}));
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        check(effects.every(a=>a.effect.getComputedTiming().endTime<=1),'no appearance motion when reduced');
      }
      for (const a of effects) if (Number.isFinite(a.effect.getComputedTiming().endTime)) a.finish();
      await wait();
    };
    await settle();
    const trigger = opener.getBoundingClientRect(), card = panel.getBoundingClientRect();
    const centerX = trigger.left + trigger.width/2;
    check(Math.abs(trigger.left-before.left)<.1 && Math.abs(trigger.top-before.top)<.1 &&
          scrollY===pageY,'opening appearance keeps the trigger and page still');
    check(card.left>=-1 && card.right<=innerWidth+1 && card.top>=-1 && card.bottom<=innerHeight+1,
          'appearance is not clipped by viewport edges');
    check(card.top>=trigger.bottom-1 && card.top-trigger.bottom<=24 && centerX>=card.left && centerX<=card.right,
          'appearance opens just below its trigger');
    check(panel.offsetWidth<=innerWidth && panel.offsetHeight<=innerHeight && panel.scrollWidth<=panel.clientWidth,
          'appearance stays in viewport');
    check(one('#studio [data-shut]').offsetWidth && one('#studio [data-shut]').getAttribute('aria-label'),
          'visible, labelled close action');
    check(one('#studio-title').textContent.trim() && panel.getAttribute('aria-labelledby')==='studio-title',
          'named appearance dialog');
    check(checked('bamboo') && checked('pavilion') && !checked('stream') &&
      selected('frequency','daily') && one('#font-value').textContent==='霞鹜文楷' &&
      one('#local-font').getAttribute('aria-haspopup')==='listbox','default settings indicated');
    check(!one('#studio [data-setting=source]') && !/诗源|本地 6 首|内置/.test(panel.textContent),
          'no source selector or local library');
    check(all('#studio [data-layer]').length===3 && all('#studio [type=range]').length===3,'three independent layers');
    check(!one('#studio p,#studio .g-poem,#studio [data-new-poem],#studio #garden-preview,#studio .studio-note') &&
      !/宋体|黑体|浏览器|取诗|明月松间照/.test(panel.textContent),'the settings card only contains controls');
    check(all('#studio [data-setting=frequency]').map(x=>x.textContent).join('|')==='每次刷新|按小时|每天',
      'three automatic schedules');
    const scroller = one('#studio .studio-body');
    scroller.scrollTop=scroller.scrollHeight;
    check(poemCalls.length===1 && calls.length===0,'opening settings does not request a poem');
    press('#studio [data-shut]');
    await settle();
    check(!panel.open && document.activeElement===opener,'close returns focus to appearance');
    check(opener.getAttribute('aria-expanded')==='false','appearance trigger reflects closed state');
    check(scrollY===pageY && opener.contains(document.elementFromPoint(
      before.left+before.width/2,before.top+before.height/2)),'close leaves trigger unobstructed');
    press('#read-poem');
    check(one('#detail').open && all('.reading .full-text p').length===4,'read full poem');
    press('[data-arrange]');
    check(!one('#detail').open && one('#studio').open,'reader to studio');
    await settle();
    const sample = one('.g-sample');
    check(sample.inert && sample.getAttribute('aria-hidden')==='true' && !sample.querySelector('[id],button'),
          'clock and verse preview has no duplicate controls or ids');
    if (matchMedia('(min-width:1100px) and (min-height:610px)').matches) {
      check(sample.offsetWidth && sample.getBoundingClientRect().right<=panel.getBoundingClientRect().left+1,
            'desktop preview and settings fit side by side');
    }
    check(scroller.scrollTop===0,'reopen at the landscape controls');
    check(one('.studio-body').scrollWidth<=one('.studio-body').clientWidth,'settings fit');
    // Compare the unscrolled layout, including the rows after the changing control.
    const geometry = () => JSON.stringify([scroller.scrollHeight,scroller.clientWidth,
      ...all('#tune,#studio,.g-row,#show-poem,#local-font,.g-hour,.g-seg [data-value=refresh],.g-show button')
        .map(el=>[el.offsetLeft,el.offsetTop,el.offsetWidth,el.offsetHeight])]);
    const initialGeometry = geometry();
    const stable = name => check(geometry()===initialGeometry,'settings stay in place: '+name);
    const first = quote();
    for (let mask=0;mask<8;mask++) {
      const layers = [['bamboo','shadow',46],['pavilion','bank',64],['stream','stream',84]];
      layers.forEach(([id],i) => { if (checked(id)!==Boolean(mask & 1<<i)) toggle(id); });
      for (const [i,[id,property,n]] of layers.entries()) {
        const on = Boolean(mask & 1<<i);
        check(checked(id)===on && one('#strength-'+id).disabled===!on && opacity(property)===(on?n/100:0),
              'layer '+id+' in combination '+mask);
      }
    }
    const drag = type => one('#strength-bamboo').dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'touch'}));
    drag('pointerdown');
    check(panel.hasAttribute('data-peek') && one('.g-range.active #strength-bamboo'),'hold opens intensity preview');
    drag('pointercancel');
    check(!panel.hasAttribute('data-peek') && panel.open,'cancel keeps settings open');
    drag('pointerdown');
    strength('bamboo',0);
    drag('pointerup');
    check(!panel.hasAttribute('data-peek') && one('#restore-bamboo span').textContent==='0%','release restores controls');
    check(!opacity('shadow') && opacity('bank')===.64 && opacity('stream')===.84,'clear only one layer');
    strength('stream',97); toggle('stream'); toggle('stream');
    check(one('#strength-bamboo').valueAsNumber===0 && quote()===first,'poem stays with background choice');
    press('#restore-bamboo');
    check(one('#strength-bamboo').valueAsNumber===46 && opacity('shadow')===.46,'reset one intensity');
    check(one('#strength-stream').valueAsNumber===97 && one('#strength-stream').getAttribute('aria-valuetext')==='97%',
          'return to independent intensity with accessible value');
    const originalFonts = window.queryLocalFonts;
    const originalQuery = navigator.permissions.query;
    let fontCalls = 0, permission = 'prompt';
    navigator.permissions.query = async descriptor => descriptor.name==='local-fonts' ?
      {state:permission} : originalQuery.call(navigator.permissions,descriptor);
    const longName = 'Another Long Local Family Name '.repeat(3).trim();
    window.queryLocalFonts = async () => {
      fontCalls++;
      return [{family:'兰亭试字'},{family:'兰亭试字'},{family:longName},{family:'<b>Test</b>'},{family:'LXGW WenKai'}];
    };
    choose('below'); choose('night'); choose('h12');
    stable('layers, orientation, theme and clock');
    // With screen blending the paper must be black, even before lowering the layer opacity.
    for (const [layer,paper] of [['bamboo','#fbf8f2'],['bank','#fdfdfd'],['stream','#fdfdfd']]) {
      const style = getComputedStyle(one('#scene .'+layer));
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.filter = style.filter;
      ctx.fillStyle = paper;
      ctx.fillRect(0,0,1,1);
      ctx.fillStyle = '#444';
      ctx.fillRect(1,0,1,1);
      const [r,g,b,,ink] = ctx.getImageData(0,0,2,1).data;
      check(style.mixBlendMode==='screen' && r+g+b===0 && ink>40,'night paper leaves only ink: '+layer);
    }
    check(fontCalls===0,'no automatic enumeration');
    const field = one('#local-font'), popup = one('#font-picker'), search = one('#font-name');
    press('#local-font'); await wait();
    check(fontCalls===0 && !one('#font-load').hidden && one('#wenkai').getAttribute('aria-selected')==='true',
          'font dropdown opens on the default without asking for access');
    permission='granted';
    one('#font-load').focus({preventScroll:true});
    press('#font-load'); await wait();
    check(fontCalls===1 && all('#font-list button').length===4 && !one('#font-list b') &&
          one('#font-load').hidden && document.activeElement===search,'one entry per family, names as text');
    const rect = popup.getBoundingClientRect(), anchor = field.getBoundingClientRect();
    const gap = popup.hasAttribute('data-up') ? anchor.top-rect.bottom : rect.top-anchor.bottom;
    check(field.getAttribute('aria-expanded')==='true' && !popup.hidden && rect.height>0 && gap>=4 && gap<=8 &&
        rect.left>=0 && rect.right<=innerWidth && rect.top>=0 && rect.bottom<=innerHeight,'font menu next to the trigger');
    stable('font dropdown');
    key(search,'ArrowDown');
    check(search.getAttribute('aria-activedescendant')===all('#font-list [role=option]')[1].id,'arrow to first local family');
    key(search,'Escape');
    check(panel.open && popup.hidden && document.activeElement===field && !one('#font-list button') &&
        field.getAttribute('aria-expanded')==='false','Escape clears the list and keeps settings open');
    key(field,'ArrowDown'); await wait();
    search.value='试字';
    search.dispatchEvent(new Event('input',{bubbles:true}));
    check(all('#font-list button').length===1,'family filter');
    key(search,'Enter');
    check(one('#font-picker').hidden && saved().font==='兰亭试字' &&
        getComputedStyle(one('#read-poem')).fontFamily.includes('兰亭试字'),'apply selected family');
    press('#local-font'); await wait();
    check(one('#font-list [aria-selected=true]').textContent==='兰亭试字','return to the selected family');
    press('#font-list [title^=Another]');
    check(popup.hidden && saved().font===longName && field.textContent===longName,'pick a family directly from the list');
    stable('long family name');
    permission='denied';
    const count = fontCalls;
    press('#local-font'); await wait();
    check(fontCalls===count && one('#font-load').hidden && one('#font-list [aria-selected=true]').textContent===longName,
          'remembered family remains available without access');
    press('#wenkai');
    check(field.textContent==='霞鹜文楷' && saved().font==='' && popup.hidden,'return to default without font access');
    let releaseFonts;
    permission='granted';
    window.queryLocalFonts = () => new Promise(resolve=>{releaseFonts=resolve;});
    press('#local-font'); await wait(); press('#local-font');
    releaseFonts([{family:'Late'}]); await wait();
    check(popup.hidden && !one('#font-list button'),'ignore font results after closing');
    window.queryLocalFonts = async () => { throw Error('declined'); };
    press('#local-font'); await wait();
    check(!search.disabled && !one('#font-use').hidden && one('#wenkai'),'declined enumeration leaves name input and default');
    panel.dispatchEvent(new Event('cancel',{cancelable:true}));
    check(panel.open && one('#font-picker').hidden && document.activeElement===one('#local-font'),'Escape returns from font list');
    window.queryLocalFonts = undefined;
    press('#local-font');
    check(!one('#font-use').hidden && one('#font-load').hidden && one('#wenkai'),'manual choice without font API');
    press('#wenkai');
    window.queryLocalFonts = originalFonts;
    navigator.permissions.query = originalQuery;
    await Promise.resolve();
    check(one('.g-time .clock small') && one('.g-time').textContent===one('#almanac').textContent,
          'preview follows the chosen clock format');
    check(root.dataset.placement==='below' && root.dataset.script==='wenkai' && root.dataset.tone==='night' &&
          one('.clock small') && saved().levels.stream===97,'appearance persists');
    hide('clock');
    check(!one('#almanac .clock') && one('#verse').offsetWidth && selected('clock','off'),'hide clock only');
    stable('clock hidden');
    choose('h24');
    press('#show-poem');
    check(!one('#verse').offsetWidth && one('#almanac .clock') && !saved().showPoem &&
          one('#verse-settings').disabled && !one('.g-lines').offsetWidth,'hide poem only');
    stable('poetry disabled');
    press('#show-poem');
    check(quote()===first && root.dataset.placement==='below','restores current poem and last orientation');
    choose('side');
    const hourly = one('#studio [data-value=hourly]'), hours = one('#hours');
    hourly.focus({preventScroll:true});
    const slot = hourly.getBoundingClientRect(), scrollTop = scroller.scrollTop;
    choose('hourly');
    const interval = hours.getBoundingClientRect();
    check(document.activeElement===hours && hourly.hidden && hours.options.length===24 &&
      ['x','y','width','height'].every(k=>Math.abs(slot[k]-interval[k])<.1) && scroller.scrollTop===scrollTop,
      'hour interval replaces the button in place with focus and scroll preserved');
    stable('hourly');
    hours.value = '24'; hours.dispatchEvent(new Event('change',{bubbles:true}));
    stable('longest interval');
    hours.value = '3'; hours.dispatchEvent(new Event('change',{bubbles:true}));
    check(hours.offsetWidth && saved().frequency==='hourly' && saved().hours===3,'hour interval');
    choose('refresh'); stable('every refresh');
    choose('hourly');
    check(hours.value==='3' && saved().hours===3,'hour interval survives frequency switches');
    choose('daily'); stable('daily');
    check(!hours.offsetWidth && saved().hours===3 && quote()===first,'no rotation on incidental changes');
    check(poemCalls.length===1 && !('source' in saved()),'old source ignored, no incidental requests');
    const bamboo = {title:'竹里馆',author:{name:'王维'},
      content:['独坐幽篁里，弹琴复长啸。','深林人不知，明月来相照。']};
    const river = {title:'宿建德江',author:{name:'孟浩然'},
      content:['移舟泊烟渚，日暮客愁新。','野旷天低树，江清月近人。']};
    toggle('stream'); toggle('pavilion');
    window.poemAnswer = bamboo;
    nextPoem(); await wait();
    check(one('.g-lines .quote').textContent===quote() &&
          one('.g-lines .credit').textContent===one('#read-poem .credit').textContent,'preview stays outside the card');
    const {url,opts} = poemCalls[1], parsed = new URL(url);
    check(parsed.origin+parsed.pathname===poetry && parsed.searchParams.get('char')==='竹' &&
          [...parsed.searchParams.keys()].sort().join(',')==='char,lang,type','bounded query');
    check(opts.credentials==='omit' && opts.redirect==='error' && opts.referrerPolicy==='no-referrer' &&
          opts.cache==='no-store','omit user data and bypass HTTP cache');
    const cached = () => JSON.parse(localStorage.getItem(cacheKey));
    check(cached().author.name==='王维','cached response');
    check(one('#read-poem .credit').textContent==='王维《竹里馆》' &&
          quote().includes('独坐幽篁里'),'online poem appears on homepage');
    press('#studio [data-shut]'); await settle();
    press('#read-poem');
    check(one('.source-label').textContent==='诗泉' && all('.full-text p').length===2,'reader uses network poem');
    window.poemAnswer = 'fail';
    press('#detail [data-new-poem]'); await wait();
    check(empty() && !one('#detail').open && !cached(),'network error removes previous poem and closes its reader');
    press('#read-poem');
    check(!one('#detail').open,'hidden poem cannot open a blank dialog');
    press('#tune'); await settle();
    check(!one('.g-lines').childElementCount,'no old verse in settings preview');
    const retry = async answer => {
      window.poemAnswer = answer;
      press('#show-poem'); press('#show-poem'); await lock();
    };
    for (const answer of [
      {title:'<i>bad</i>',author:{name:'甲'},content:['偷偷输入字，应该无效的。']},
      {...river,extra:'水'.repeat(11000)}, {...river,content:[]},
      new Response('{"data":null}',{status:503}), new Response('invalid',{headers:{'Content-Type':'application/json'}})
    ]) {
      const start = poemCalls.length;
      await retry(answer);
      check(empty() && !cached() && !one('.g-lines').offsetWidth && poemCalls.length===start+1,
            'bad responses are silent, with no fallback or retry loop');
    }
    await retry(river);
    const loaded = poemCalls.length;
    check(quote().includes('移舟泊烟渚') && cached(),'explicit retry after failure');
    window.poemAnswer='pending'; nextPoem(); nextPoem();
    check(one('#verse [data-new-poem]').disabled && poemCalls.length===loaded+1,'one request at a time');
    press('#show-poem'); await wait();
    check(poemCalls.at(-1).opts.signal.aborted && empty() && !one('#verse [data-new-poem]').disabled,
          'hiding poetry aborts the request');
    press('#show-poem');
    check(quote().includes('移舟泊烟渚') && poemCalls.length===loaded+1,'cancellation keeps the valid interval');
    Object.defineProperty(navigator,'onLine',{value:false,configurable:true});
    window.dispatchEvent(new Event('offline'));
    check(empty() && one('#almanac').offsetWidth,'offline hides the verse without hiding the clock');
    delete navigator.onLine;
    window.dispatchEvent(new Event('online')); await lock();
    check(quote().includes('移舟泊烟渚'),'returned online within interval');

    // Exercise the hour and local-midnight boundaries without waiting for real time.
    const RealDate = Date, at = cached().at;
    let now = at;
    const resumeAt = async time => {
      now = time;
      window.dispatchEvent(new StorageEvent('storage',{key:'pavilion:garden:v1'}));
      await lock();
    };
    try {
      window.Date = class extends RealDate {
        constructor(...args) { super(...(args.length ? args : [now])); }
        static now() { return now; }
      };
      choose('hourly');
      const count = poemCalls.length;
      window.poemAnswer = bamboo;
      await resumeAt(at+3*3600000-1);
      check(poemCalls.length===count,'three hours not yet elapsed');
      await resumeAt(at+3*3600000);
      check(quote().includes('独坐幽篁里') && poemCalls.length===count+1,'three-hour fetch');
      choose('daily');
      const midnight = new Date(now).setHours(24,0,0,0);
      await resumeAt(midnight-1);
      check(poemCalls.length===count+1,'wait for the local date');
      press('#show-poem');
      await resumeAt(midnight);
      check(empty() && poemCalls.length===count+1,'no fetch while disabled');
      window.poemAnswer='fail';
      press('#show-poem'); await lock();
      check(empty() && !cached() && poemCalls.length===count+2,'no expired poem when the next day fails');
      choose('below'); choose('side'); await lock();
      check(empty() && poemCalls.length===count+2,'incidental edits do not retry a failed request');
      await retry(river);
      check(quote().includes('移舟泊烟渚') && cached().at===midnight,'recovery on re-enable');
      choose('refresh');
      await resumeAt(midnight+86400000);
      check(poemCalls.length===count+3,'a preference sync is not a page refresh');
    } finally {
      window.Date = RealDate;
      choose('daily');
      window.poemAnswer=river;
      nextPoem(); await wait();
    }
    press('#studio [data-reset]');
    check(root.dataset.script==='wenkai' && one('#strength-stream').valueAsNumber===84,'restore all');
    check(checked('bamboo') && checked('pavilion') && !checked('stream') && selected('placement','side') &&
          selected('frequency','daily') && selected('clock','h24') && selected('tone','auto'),
          'restore highlighted settings');
    if (editor==='portable') { toggle('stream'); choose('hourly'); await lock(); }
    press('#data-notes');
    check(one('#detail').open && one('#inside').textContent.includes('从诗泉获取') &&
          !one('#inside').textContent.includes('本地 6 首'), 'online poetry in data notes');
    press('#detail [data-close]');
    layout('poetry');
  }
  function checkAppearance() {
    const root = document.documentElement, seal = one('#seal'), scene = one('#scene .ly-far');
    const first = one('#verse .lines').textContent;
    seal.focus();
    press('#seal');
    check(one('#verse .lines').textContent!==first && document.activeElement===seal,'keyboard verse change');
    press('#tune');
    check(one('#studio').open && !one('#detail').open,'appearance dialog');
    check(one('.studio-body').scrollWidth<=one('.studio-body').clientWidth,'appearance width');
    const choose = (key,value)=>press(`[data-look="${key}"][data-value="${value}"]`);
    choose('tone','dusk');
    choose('season','autumn');
    choose('ink','rouge');
    choose('density','compact');
    check(root.dataset.tone==='dusk' && root.dataset.season==='autumn' &&
          root.dataset.ink==='rouge' && root.dataset.density==='compact','colour and layout');
    choose('clock','off');
    if (one('.shortcut')) check(one('.shortcut .more').offsetWidth>0,'compact detail button');
    press('[data-flip=verse]');
    check(!one('.clock') && !one('#verse').offsetWidth,'hide clock and verse');
    choose('canvas','off');
    check(!one('#scene').offsetWidth,'plain paper');
    one('#grain').value='25';
    one('#grain').dispatchEvent(new Event('input',{bubbles:true}));
    check(one('#grain-out').textContent==='25%' && JSON.parse(localStorage.getItem('pavilion:look')).grain===25,'save grain');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      check(one('[data-look=motion]').disabled && !one('#studio-calm').hidden,'respect reduced motion');
    } else choose('motion','still');
    check(root.dataset.motion==='still','still setting');
    press('#studio [data-reset]');
    check(one('.clock') && one('#verse').offsetWidth && one('#scene').offsetWidth &&
          root.dataset.ink==='bamboo' && root.dataset.density==='airy','reset appearance');
    check(one('#scene .ly-far')===scene,'preserve landscape');
    if (editor==='portable') choose('ink','indigo');
    press('#studio [data-shut]');
    check(!one('#studio').open,'close appearance');
    layout('appearance');
  }
  async function checkPortable() {
    const captures = [];
    // Chrome's virtual clock can expire before a multi-megabyte Blob.text()
    // round trip finishes. Keep the actual serialized inputs alongside the blobs.
    window.Blob = class extends Blob {
      constructor(parts, options) {
        super(parts, options);
        this.source = parts.join('');
      }
    };
    URL.createObjectURL = blob => { captures.push(blob); return 'blob:mock'; };
    HTMLAnchorElement.prototype.click = () => {};
    check(all('.shortcut').length===0,'blank profile');
    const tabs = () => all('#nav a').map(a=>a.hash).join(',');
    check(tabs()==='' && !one('#query').offsetWidth && !one('#sync button'),'clean first launch');
    check(!one('#timer,#refresh') && one('#view [data-import]'),'direct import without live controls');
    await tab('activity');
    check(one('.welcome') && location.hash==='#home','activity unavailable in standalone package');
    press('#view [data-add]');
    press('#inside [data-close]');
    check(!one('#detail').open,'back returns to welcome');
    press('#view [data-add]');
    check(one('#detail').open,'add from welcome');
    check(one('#detail').scrollWidth<=one('#detail').clientWidth,'editor width');
    one('#entry-name').value='云端 · Notebook <intranet>';
    one('#entry-url').value='https://files.lan.example/';
    press('#detail [data-apply]');
    await wait();
    check(all('.shortcut').length===1,'created one service');
    check(tabs()==='#home,#directory' && one('#query').offsetWidth,'bookmarks unlock search and directory');
    check(one('.launch').href==='https://files.lan.example/','service address');
    check(one('.launch').textContent.includes('<intranet>'),'service title treated as text');
    press('#detail [data-close]');
    press('#view [data-pin]');
    check(one('#view [data-pin]').ariaPressed==='true','pin survives rerender');
    press('header [data-manage]');
    press('#detail [data-backup]');
    press('#detail [data-savepage]');
    check(captures.length===2,'configuration and personal page downloads');
    check(captures.every(blob => blob.size === new TextEncoder().encode(blob.source).byteLength),
          'all exported bytes present');
    check(captures[0].type==='application/json' && captures[1].type==='text/html;charset=utf-8','download types');
    const profile = JSON.parse(captures[0].source);
    const saved = new DOMParser().parseFromString(captures[1].source,'text/html');
    const embedded = JSON.parse(saved.querySelector('#bootstrap').textContent);
    const {version,appearance,...legacy} = profile;
    check(version===1 && profile.services[0].pinned && !profile.network,'v1 exports pins without synthetic topology');
    check(JSON.stringify(embedded.site)===JSON.stringify(legacy),'portable configuration matches backup');
    check(JSON.stringify(embedded.appearance)===JSON.stringify(appearance),'same preferences in HTML and JSON');
    check(poetry ? appearance.garden.layers.stream && appearance.garden.frequency==='hourly'
                 : appearance.scroll.ink==='indigo','exports current appearance');
    if (poetry) {
      check(appearance.garden.showPoem && !('source' in appearance.garden) && embedded.poetry===poetry,'keep switch without obsolete source');
      check(!captures[0].source.includes('移舟泊烟渚') && !profile.status && !profile.cachedPoem,'no sample or poem in JSON');
      check(!captures[1].source.includes('移舟泊烟渚') && !captures[1].source.includes('明月松间照'),'no fetched or bundled verse in a saved homepage');
      check(!saved.querySelector('#verse *, #desk') && !embedded.cachedPoem,'reader and cache excluded');
      check(saved.querySelector('style').textContent.includes('data:font/woff2'),'font follows portable page');
      check(saved.head.innerHTML.includes('Copyright 2021-2026 LXGW') &&
            saved.head.innerHTML.includes('The Inter Project Authors'),'licenses follow portable page');
    }
    check(!saved.documentElement.hasAttribute('style') && !saved.querySelector('#scene *,#shade,#studio *'),'clean page template');
    check(!saved.querySelector('dialog[open],.shortcut'),'transient components excluded from export');
    check(!saved.querySelector('#import-file'),'file chooser excluded from export');
    press('#detail [data-close]');
    await tab('directory');
    check(one('.address [data-edit]') && !one('.address [data-path]'),'plain bookmark has no synthetic route');
    press('.address [data-edit]');
    const confirmBefore = window.confirm;
    window.confirm = ()=>true;
    press('#detail [data-delete]');
    await wait();
    press('#detail [data-close]');
    check(one('.welcome') && !tabs() && location.hash==='#home','deleting last item restores welcome');
    const picker = one('#import-file');
    const file={size:1024};
    Object.defineProperty(picker,'files',{value:[file]});
    const upload=async (raw,size=1024)=>{
      file.size=size;
      file.text=async()=>JSON.stringify(raw);
      picker.dispatchEvent(new Event('change',{bubbles:true}));
      await wait();
    };
    const imported = {...legacy,devices:[{id:'home',name:'Home'}],services:[{...legacy.services[0],host:'home'}]};
    await upload(imported);
    check(one('#detail').open,'legacy profile accepted');
    press('#detail [data-backup]');
    const migrated=JSON.parse(captures.at(-1).source);
    check(migrated.version===1 && migrated.network.devices[0].id==='home' && !migrated.devices,'migrate topology on export');
    check(JSON.stringify(migrated.appearance)===JSON.stringify(appearance),'legacy import leaves preferences alone');
    const custom={...migrated,title:'New profile',appearance:{
      garden:{clock:'h12',layers:{bamboo:false},levels:{bamboo:0},showPoem:false,hours:3,font:'Sample Font'},
      scroll:{clock:'h12',ink:'soot',grain:0}
    }};
    let accepted=false, prompts=0;
    window.confirm=()=>{ prompts++; return accepted; };
    await upload(custom);
    check(prompts===1 && document.documentElement.dataset.clock==='h24','cancel before applying settings');
    accepted=true;
    const badProfiles=[
      {...custom,version:2}, {...custom,version:true}, {...custom,version:null}, {...legacy,demo:true},
      {...custom,appearance:{garden:{hours:0}}}, {...custom,appearance:{garden:{layers:{bamboo:'true'}}}},
      {...custom,appearance:{garden:{font:'a\nb'}}}, {...custom,appearance:{scroll:{grain:101}}},
      {...custom,appearance:{garden:{cachedPoem:'no'}}}, {...custom,network:{devices:[]}},
      {...custom,network:{...custom.network,sites:[{id:'constructor',name:'invalid'}]}},
      {...custom,services:[...custom.services,...custom.services]},
      {...custom,services:[{...custom.services[0],url:'https://files.example/?q=bad'}]},
      {...custom,services:[{...custom.services[0],url:'https://files.example:70000/'}]},
      {...custom,services:[{...custom.services[0],url:'https://256.300.1.1/'}]},
      {...custom,services:[{...custom.services[0],url:'https://files|bad.example/'}]},
      {...custom,network:{...custom.network,links:[{from:'home',to:'home',label:'bad'}]}},
      {...custom,status:{}}, {...legacy,network:{}}
    ];
    for (const bad of badProfiles) await upload(bad);
    await upload(custom,1024*1024+1);
    press('#detail [data-backup]');
    check(prompts===1 && JSON.stringify(migrated)===JSON.stringify(JSON.parse(captures.at(-1).source)),
          'invalid and oversized files leave profile and appearance intact');
    await upload(custom);
    check(prompts===2 && document.documentElement.dataset.clock==='h12','valid v1 applies settings');
    press('#detail [data-backup]');
    const after=JSON.parse(captures.at(-1).source);
    check(after.title===custom.title && after.services[0].pinned && after.network.devices[0].id==='home','v1 round trip');
    check(after.appearance.garden.levels.bamboo===0 && !after.appearance.garden.layers.bamboo &&
          after.appearance.garden.font==='Sample Font' && after.appearance.scroll.grain===0,'preserve both editions and zero values');
    if (poetry) check(after.appearance.garden.layers.stream && one('#verse').hidden &&
                      after.appearance.garden.frequency==='hourly','merge partial scenery and stop poetry');
    else check(document.documentElement.dataset.ink==='soot','apply imported scroll settings');
    window.confirm = confirmBefore;
    press('#detail [data-close]');
    check(tabs()==='#home,#network,#directory','configured paths unlock local topology only');
    await tab('network');
    check(all('#graph .node').length===1 && !one('#probe'),'device from imported profile');
    press('[data-page="services"]');
    check(all('#graph [data-service]').length===1,'service from imported profile');
    check(calls.length===0,'no requests during editing');
    layout('portable');
  }
  try {
    layout('home');
    if (poetry) await checkPoetry();
    else checkAppearance();
    if (editor==='portable') {
      await checkPortable();
      return;
    }
    check(all('.shortcut').length===6,'launch cards');
    check(all('a[href^=http]').length===0,'demo should not link to remote services');
    check(calls.length===0,'initial network requests');
    const filter = value => {
      if (!poetry) return press('[data-scope="'+value+'"]');
      one('#scope-filter').value=value;
      one('#scope-filter').dispatchEvent(new Event('change',{bubbles:true}));
    };
    filter('lan');
    check(all('.shortcut').length===3,'LAN filter');
    filter('private');
    check(all('.shortcut').length===3,'private filter');
    filter('all');
    press('[data-pin="metrics"]');
    filter('pinned');
    check(all('.shortcut').length===4,'pin');
    press('[data-pin="metrics"]');
    check(all('.shortcut').length===3,'unpin');
    filter('all');
    key(document.body,'/');
    check(document.activeElement===one('#query'),'search shortcut');
    find('console.harbor');
    check(all('.shortcut').length===1,'search domains');
    check(!one('main').classList.contains('enter'),'instant search results');
    key(one('#query'),'ArrowDown');
    check(document.activeElement===one('.launch'),'focus first result');
    one('#query').focus();
    check(!key(one('#query'),'Enter'),'consume Enter before dialog focus changes');
    check(one('#detail').open,'inspect shortcut');
    press('#detail [data-path]');
    check(all('.steps li').length===5,'configured service path');
    layout('paths');
    press('[data-page="services"]');
    check(all('#graph [data-service]').length===6,'service layout');
    layout('services');
    const downloads = [];
    URL.createObjectURL = blob => { downloads.push(blob); return 'blob:mock'; };
    HTMLAnchorElement.prototype.click = () => {};
    press('#export');
    press('[data-page="network"]');
    check(all('#graph .node').length===8,'device inventory');
    check(all('#graph .outbound').length===2,'direction');
    check(all('#graph .offline').length===1,'offline device');
    check(all('#graph .wire.static').length===1,'configured links');
    check(all('#graph .wire[data-pair]').length===8,'deduplicated pairs');
    key(one('[data-node="pier"]'),'Enter');
    check(one('#inspector').textContent.includes('192.0.2.1'),'keyboard node');
    press('#inspector [data-device="pier"]');
    check(one('#detail').open,'device detail');
    press('#detail [data-close]');
    press('[data-clear]');
    press('#export');
    check(downloads.length===2,'export');
    for (const blob of downloads) {
      const doc = new DOMParser().parseFromString(await blob.text(),'image/svg+xml');
      check(!doc.querySelector('parsererror,script,[data-device]'),'SVG parses and is static');
      check(!!doc.querySelector('text') && !doc.documentElement.outerHTML.includes('var(--'),'SVG styles');
    }
    find('nonexistent');
    check(all('#graph .node.filtered').length===8,'device filter');
    key(one('#query'),'Escape');
    check(!one('#query').value,'clear filter');
    one('#probe').click();
    check(all('.wire[data-pair]').length===6,'hide collectors');
    one('#probe').click();
    layout('network');
    await tab('activity');
    check(all('.pair-row').length===8,'activity');
    press('[data-pair]');
    check(one('#detail').textContent.includes('UTC'),'observation detail');
    press('#detail [data-close]');
    await tab('directory');
    check(all('.address').length===14,'directory');
    find('192.0.2.10');
    check(all('.address').length===1,'LAN lookup');
    let copied;
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{copied=value;}}});
    press('[data-copy]');
    check(copied==='192.0.2.10','copy');
    press('[data-locate]');
    check(one('.chosen')?.dataset.node==='atlas','locate');
    check(calls.length===0,'no requests beyond any configured poetry endpoint');
  } catch (error) { failures.push(String(error)); }
  finally { report(); }
},60);
