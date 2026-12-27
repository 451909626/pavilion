// Local clock, traditional calendar and the inscription on the home scroll. Computed offline.
const branchNames = '子丑寅卯辰巳午未申酉戌亥';
const watchNames = ['夜半','鸡鸣','平旦','日出','食时','隅中','日中','日昳','晡时','日入','黄昏','人定'];
const solarTerms = ('小寒 大寒 立春 雨水 惊蛰 春分 清明 谷雨 立夏 小满 芒种 夏至 ' +
  '小暑 大暑 立秋 处暑 白露 秋分 寒露 霜降 立冬 小雪 大雪 冬至').split(' ');
// Day-of-month constants for 2001 to 2099, with the published exceptions.
const termBase = [5.4055,20.12,3.87,18.73,5.63,20.646,4.81,20.1,5.52,21.04,5.678,21.37,
                  7.108,22.83,7.5,23.13,7.646,23.042,8.318,23.438,7.438,22.36,7.18,21.94];
const termShift = {'2026-3':-1,'2084-5':1,'2008-9':1,'2016-12':1,'2002-14':1,'2089-19':1,
                   '2089-20':1,'2021-23':-1,'2019-0':-1,'2082-1':1};
function termDay(year, index) {
  const y = year % 100;
  return Math.floor(y * .2422 + termBase[index]) - Math.floor((index < 4 ? y - 1 : y) / 4)
    + (termShift[year + '-' + index] || 0);
}
let lunarFormat;
function lunarDate(date) {
  try {
    lunarFormat ??= new Intl.DateTimeFormat('zh-CN-u-ca-chinese-nu-latn', {year:'numeric', month:'long', day:'numeric'});
    if (lunarFormat.resolvedOptions().calendar !== 'chinese') return null;
    const parts = Object.fromEntries(lunarFormat.formatToParts(date).map(p => [p.type, p.value]));
    const day = parseInt(parts.day, 10);
    if (!parts.month || !(day >= 1 && day <= 30)) return null;
    const name = day === 10 ? '初十' : day === 20 ? '二十' : day === 30 ? '三十'
      : '初十廿三'[Math.floor(day / 10)] + '十一二三四五六七八九'[day % 10];
    const month = parts.month.replace('十一月','冬月').replace('十二月','腊月');
    return {year: /^[甲乙丙丁戊己庚辛壬癸]/.test(parts.yearName || '') ? parts.yearName + '年' : '', month, day, name};
  } catch { return null; }
}
function almanac(now) {
  const hour = now.getHours(), slot = Math.floor(((hour + 1) % 24) / 2);
  const year = now.getFullYear(), month = now.getMonth(), day = now.getDate();
  let term = '', termToday = false;
  let season = ['winter','winter','spring','spring','spring','summer','summer','summer','autumn','autumn','autumn','winter'][month];
  if (year > 2000 && year < 2100) {
    const first = termDay(year, month * 2), second = termDay(year, month * 2 + 1);
    const index = day >= second ? month * 2 + 1 : day >= first ? month * 2 : (month * 2 + 23) % 24;
    term = solarTerms[index];
    termToday = day === first || day === second;
    season = index >= 2 && index < 8 ? 'spring' : index >= 8 && index < 14 ? 'summer'
      : index >= 14 && index < 20 ? 'autumn' : 'winter';
  }
  const time = hour + now.getMinutes() / 60;
  const phase = time >= 5 && time < 7.5 ? 'dawn' : time >= 7.5 && time < 17 ? 'day' : time >= 17 && time < 19.5 ? 'dusk' : 'night';
  return {slot, shichen: branchNames[slot] + '时', watch: watchNames[slot], term, termToday, season, phase,
          lunar: lunarDate(now), stamp: year * 10000 + month * 100 + day};
}
let today = almanac(new Date());

// Lines from the Orchid Pavilion preface (353 CE). Shown two columns at a time, right to left.
const verses = [
  ['天朗气清','惠风和畅'], ['群贤毕至','少长咸集'], ['崇山峻岭','茂林修竹'], ['清流激湍','映带左右'],
  ['流觞曲水','列坐其次'], ['一觞一咏','畅叙幽情'], ['仰观宇宙之大','俯察品类之盛'], ['游目骋怀','极视听之娱'],
  ['欣于所遇','快然自足'], ['悟言一室之内','放浪形骸之外'], ['情随事迁','感慨系之'], ['后之视今','犹今之视昔'],
];
let verseAt = Math.floor(Date.now() / 864e5) % verses.length;
function drawVerse(fresh) {
  // Keep the seal in place so repeated keyboard activations retain focus.
  const verse = $('#verse');
  if (!verse.firstChild) verse.innerHTML = `<p class="lines" aria-live="polite" aria-atomic="true"></p>
    <button id="seal" class="seal" type="button" aria-label="换一句题字" title="换一句题字"><span>兰亭</span></button>`;
  const lines = verse.querySelector('.lines');
  lines.classList.toggle('fresh', fresh);
  lines.innerHTML = verses[verseAt].map(line => `<span>${line}</span>`).join('');
}
function nextVerse() {
  verseAt = (verseAt + 1) % verses.length;
  drawVerse(true);
  return verses[verseAt].join('，');
}
let almanacShown = '';
function drawAlmanac() {
  const now = new Date(), hour = now.getHours(), minute = String(now.getMinutes()).padStart(2,'0');
  const half = look.clock === 'h12', lunar = today.lunar;
  const digits = half ? hour % 12 || 12 : String(hour).padStart(2,'0');
  const range = h => String((h + 24) % 24).padStart(2,'0') + ':00';
  const start = today.slot * 2 - 1;
  const when = [
    look.shichen ? `<b class="shichen" title="${today.shichen} · ${today.watch}，${range(start)} 至 ${range(start + 2)}">${today.shichen}</b>` : '',
    look.clock !== 'off' ? `<span class="date">${now.getMonth() + 1}月${now.getDate()}日 周${'日一二三四五六'[now.getDay()]}</span>` : '',
    look.calendar && (lunar || today.term) ? `<span class="lunar">${[lunar && lunar.year + lunar.month + lunar.name,
      today.term && (today.termToday ? '今日' : '') + today.term].filter(Boolean).join(' · ')}</span>` : '',
  ].join('');
  const html = (when ? `<div class="when">${when}</div>` : '') + (look.clock === 'off' ? '' :
    `<time class="clock" datetime="${String(hour).padStart(2,'0')}:${minute}">${digits}<i>:</i>${minute}${
      half ? `<small>${hour < 12 ? '上午' : '下午'}</small>` : ''}</time>`);
  if (html !== almanacShown) $('#almanac').innerHTML = almanacShown = html;
}
// One timer, aligned to the minute. It is cleared while the tab is hidden.
let almanacTimer;
function runAlmanac() {
  clearTimeout(almanacTimer);
  if (document.hidden) return;
  const before = today;
  today = almanac(new Date());
  if (before.phase !== today.phase || before.stamp !== today.stamp) applyLook();
  else drawAlmanac();
  almanacTimer = setTimeout(runAlmanac, 60050 - Date.now() % 60000);
}
