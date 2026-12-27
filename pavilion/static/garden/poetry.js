// Only a valid response from Shiquan supplies text. The page and its exports contain no poems.
const poemKey = storagePrefix + 'shiquan:v2';
const poetryNote = '<p>开启诗词后，兰亭会从诗泉获取古诗，按设定的频率换诗，也可手动换一首。关闭诗词即可停止请求。'
  + '请求只含预设的语言、体裁和景物关键词，不含搜索内容、字体或网络配置。诗泉可能看到出口 IP 和浏览器发送的来源标识。'
  + '按小时或每天换诗时，浏览器会在当前周期内复用取到的诗。取诗失败时，主页不显示诗词。</p>'
  + '<p>首次读取本机字体需在字体下拉框中授权。授权后，展开下拉框时才读取列表。兰亭只保存所选字体的名称。</p>';
function poemKeyword() {
  const {bamboo,pavilion,stream} = look.layers;
  return stream ? '水' : bamboo && pavilion ? '泉' : bamboo ? '竹' : pavilion ? '山' : '风';
}
const couplet = /^(\p{Script=Han}{4,9})[，、](\p{Script=Han}{4,9})[。！？；]$/u;
const validWords = (s, max) => typeof s === 'string' && s.length > 0 && s.length <= max &&
  !/[\u0000-\u001f\u007f<>\u202a-\u202e\u2066-\u2069]/u.test(s) && /\p{Script=Han}/u.test(s);
function normalizePoem(raw, char) {
  const title = raw?.title, author = raw?.author?.name, content = raw?.content;
  if (!validWords(title, 100) || !validWords(author, 40) ||
      !Array.isArray(content) || !content.length || content.length > 64 || !content.every(s => validWords(s, 180))) return null;
  const lines = content.map(s => s.trim());
  const preferred = lines.findIndex(line => line.includes(char) && couplet.test(line));
  const choice = preferred < 0 ? lines.findIndex(line => couplet.test(line)) : preferred;
  return choice < 0 ? null : {title, author, content:lines, choice};
}

let currentPoem = null, paintedPoem = null, poemRequest = null, failedAt = 0, poemTimer;

function nextPoemTime(at) {
  if (!at) return 0;
  if (look.frequency === 'refresh') return Infinity;
  if (look.frequency === 'hourly') return at + look.hours * 3600000;
  // Midnight follows the local calendar even when a day isn't 24 hours long.
  const day = new Date(at);
  return day.setHours(24,0,0,0);
}
function storedPoem() {
  if (look.frequency === 'refresh') return null;
  try {
    const raw = JSON.parse(localStorage.getItem(poemKey));
    const at = raw?.at, now = Date.now();
    if (!Number.isSafeInteger(at) || at <= 0 || at > now || nextPoemTime(at) <= now) return null;
    const poem = normalizePoem(raw, typeof raw.char === 'string' ? raw.char : '');
    return poem && {...poem,at};
  } catch { return null; }
}
function updatePoemButtons() {
  const busy = Boolean(poemRequest);
  for (const button of $$('[data-new-poem]')) {
    button.disabled = busy;
    button.setAttribute('aria-busy',String(busy));
    button.title = busy ? '正在取诗' : '从诗泉换一首';
  }
}
function paintPoem(poem) {
  if (paintedPoem === poem) return;
  paintedPoem = poem;
  const read = $('#read-poem'), article = $('#inside .reading');
  $('#verse').hidden = !poem;
  if (!poem) {
    read.replaceChildren();
    read.removeAttribute('aria-label');
    if (article) {
      if ($('#detail').open) $('#detail').close();
      article.remove();
    }
    return;
  }
  const line = poem.content[poem.choice];
  const [,first,second] = line.match(couplet);
  const title = poem.title.length > 16 ? poem.title.slice(0,15) + '…' : poem.title;
  const sign = poem.author + '《' + title + '》';
  read.innerHTML = '<span class="quote"><span class="upper"></span><span class="lower"></span></span><span class="credit"></span>';
  read.querySelector('.upper').textContent = first;
  read.querySelector('.lower').textContent = second;
  read.querySelector('.credit').textContent = sign;
  read.setAttribute('aria-label',line + ' ' + sign + '，读全诗');
  if ($('#detail').open && article) writeFullPoem();
}
function writeFullPoem() {
  const poem = paintedPoem;
  const article = $('#inside .reading');
  article.querySelector('h2').textContent = poem.title;
  article.querySelector('.byline').textContent = poem.author;
  const text = article.querySelector('.full-text');
  text.replaceChildren(...poem.content.map((line, i) => {
    const p = document.createElement('p');
    p.textContent = line;
    if (poem.choice === i) p.className = 'quoted';
    return p;
  }));
  $('#detail').scrollTop = 0;
}
function readPoem() {
  if (!paintedPoem) return;
  detail = null; // A live network update must not replace the open poem.
  $('#inside').innerHTML = `<article class="reading">
    <h2 id="detail-title"></h2><p class="byline"></p><div class="full-text"></div>
    <div class="poem-actions"><span class="source-label">诗泉</span>
      <button type="button" class="secondary" data-new-poem>${icon('refresh')}换一首</button>
      <button type="button" class="secondary" data-arrange>版式与背景</button></div></article>`;
  writeFullPoem();
  updatePoemButtons();
  $('#detail').showModal();
}
function stopPoemRequest() {
  if (!poemRequest) return;
  poemRequest.abort();
  poemRequest = null;
  updatePoemButtons();
}
async function readPoemResponse(response) {
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw Error();
  const limit = 32768;
  const reader = response.body.getReader();
  const bytes = new Uint8Array(limit);
  let size = 0;
  try {
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      if (size + value.byteLength > limit) {
        await reader.cancel();
        throw Error();
      }
      bytes.set(value, size);
      size += value.byteLength;
    }
  } finally { reader.releaseLock(); }
  return JSON.parse(new TextDecoder().decode(bytes.subarray(0, size)))?.data;
}
function poemVisible() {
  return look.showPoem && navigator.onLine && !document.hidden && page === 'home';
}
async function newPoem(manual = false) {
  if (poemRequest || !poemVisible()) return;
  clearTimeout(poemTimer);
  const controller = poemRequest = new AbortController();
  updatePoemButtons();
  const obtain = async () => {
    if (poemRequest !== controller) return;
    // Another tab may have finished while this tab waited for the lock.
    if (!manual) {
      const shared = storedPoem();
      if (shared) {
        currentPoem = shared;
        failedAt = 0;
        return;
      }
    }
    const timeout = setTimeout(() => controller.abort(), 12000);
    const char = poemKeyword();
    const params = new URLSearchParams({lang:'zh-Hans', type:Math.random()<.5?'五言绝句':'七言绝句', char});
    try {
      const response = await fetch(boot.poetry + '?' + params, {
        credentials:'omit', referrerPolicy:'no-referrer', redirect:'error', mode:'cors',
        cache:'no-store', signal:controller.signal,
      });
      const poem = normalizePoem(await readPoemResponse(response),char);
      if (!poem || controller.signal.aborted) throw Error();
      if (poemRequest !== controller) return;
      currentPoem = {...poem,at:Date.now()};
      failedAt = 0;
      if (look.frequency !== 'refresh') {
        try {
          localStorage.setItem(poemKey,JSON.stringify({at:currentPoem.at,char,title:poem.title,
            author:{name:poem.author},content:poem.content}));
        } catch { /* Tab only. */ }
      }
    } catch {
      if (poemRequest !== controller) return;
      // An unsuccessful replacement must never resurrect the previous poem on reload.
      currentPoem = null;
      failedAt = Date.now();
      try { localStorage.removeItem(poemKey); } catch { /* Tab only. */ }
    } finally { clearTimeout(timeout); }
  };
  try {
    if (manual || look.frequency === 'refresh' || !navigator.locks) await obtain();
    else await navigator.locks.request(poemKey,{signal:controller.signal},obtain);
  } catch {
    // Some contexts allow fetch but restrict Web Locks.
    if (poemRequest === controller && !controller.signal.aborted) await obtain();
  } finally {
    if (poemRequest === controller) {
      poemRequest = null;
      updatePoemButtons();
      syncPoem();
    }
  }
}
function syncPoem() {
  clearTimeout(poemTimer);
  if (!poemVisible()) {
    stopPoemRequest();
    if (!look.showPoem || !navigator.onLine) {
      failedAt = 0;
      paintPoem(null);
    }
    return;
  }
  if (poemRequest) return;
  // Failures postpone only this tab's automatic retry. A reload can try again immediately.
  const next = nextPoemTime(currentPoem?.at || failedAt);
  if (next <= Date.now()) {
    currentPoem = null;
    paintPoem(null);
    newPoem();
    return;
  }
  paintPoem(currentPoem);
  if (Number.isFinite(next)) poemTimer = setTimeout(syncPoem,Math.max(1,next - Date.now()));
}
function startPoem() {
  const slot = $('#verse');
  slot.hidden = true;
  $('main').append(slot);
  slot.innerHTML = `<button id="read-poem" type="button" title="读全诗" aria-haspopup="dialog"></button>
    <button type="button" class="poem-next" aria-label="换一首" data-new-poem>${icon('refresh')}</button>`;
  $('#read-poem').addEventListener('click',readPoem);
  document.addEventListener('click',event => {
    if (event.target.closest('[data-new-poem]') && paintedPoem) newPoem(true);
    if (event.target.closest('[data-arrange]')) {
      $('#detail').close();
      openStudio();
    }
  });
  addEventListener('offline',syncPoem);
  addEventListener('online',syncPoem);
  addEventListener('storage',event => {
    if (event.key !== poemKey || look.frequency === 'refresh' || poemRequest) return;
    currentPoem = storedPoem();
    failedAt = currentPoem ? 0 : Date.now();
    syncPoem();
  });
}
