// Six two-tone outline glyphs from the approved desk mockup. All other icons
// still use the shared local symbol library.
const gardenGlyphs = {
  folder: '<rect class="wash" x="15" y="21" width="36" height="27" rx="6"/><path d="M8 16.5A4.5 4.5 0 0 1 12.5 12h8.2a3 3 0 0 1 2.2 1l2.7 3a3 3 0 0 0 2.2 1h11.7A4.5 4.5 0 0 1 44 21.5v16a4.5 4.5 0 0 1-4.5 4.5h-27A4.5 4.5 0 0 1 8 37.5Z"/><path class="accent" d="M15 34h10"/>',
  router: '<rect class="wash" x="14" y="35" width="38" height="14" rx="5"/><rect x="8" y="29" width="38" height="14" rx="5"/><circle class="spot" cx="15.5" cy="36" r="1.5"/><circle class="spot" cx="21" cy="36" r="1.5"/><path d="M31 36h8"/><path class="accent" d="M17.5 17.5a13.4 13.4 0 0 1 19 0M21.8 22.2a7.4 7.4 0 0 1 10.4 0"/><circle class="pinpoint" cx="27" cy="25.2" r="1.5"/>',
  house: '<circle class="wash" cx="38" cy="37" r="12"/><path d="M8.5 25.5 27 10.5l18.5 15M13 22v19.5a4.5 4.5 0 0 0 4.5 4.5h19a4.5 4.5 0 0 0 4.5-4.5V22"/><rect class="accent" x="19.5" y="29.5" width="15" height="9" rx="4.5"/><circle class="pinpoint" cx="30" cy="34" r="2"/>',
  terminal: '<rect class="wash" x="14" y="18" width="38" height="31" rx="6"/><rect x="8" y="12" width="38" height="31" rx="5"/><path d="M16 21.5l6 6-6 6"/><path class="accent" d="M26.5 33.5h9" stroke-width="2"/>',
  book: '<path class="wash" d="M33 21c4-3 11-4 18.5-3v27C44 44 37 45 33 48z"/><path d="M27 16c-4-3-11-4-18.5-3v27c7.5-1 14.5 0 18.5 3 4-3 11-4 18.5-3V13C38 12 31 13 27 16zM27 16v27"/><path class="accent" d="M14 21.5h7.5M14 27.5h5"/>',
  pulse: '<circle class="wash" cx="32" cy="33" r="17"/><circle cx="26" cy="27" r="17"/><path class="accent" d="M15 27h5l3-7 5 14 3-7H37"/>',
};
function gardenScope(items) {
  return `<select aria-label="筛选入口" id="scope-filter">${items.map(([value,name]) =>
    `<option value="${value}"${value === scope ? ' selected' : ''}>${name}</option>`).join('')}</select>`;
}
function homeMast() {
  return `<h1>${e(site.title)}</h1>`;
}
function gardenCard(s) {
  const glyph = has(gardenGlyphs,s.icon) ? s.icon : 'default';
  const mark = glyph === 'default' ? icon(s.icon) :
    `<svg viewBox="0 0 56 56" aria-hidden="true" class="launch-icon" ${strokes}>${gardenGlyphs[glyph]}</svg>`;
  const content = `<span class="glyph glyph-${glyph}">${mark}</span><span class="service-title">${e(s.name)}</span>`;
  const pinned = pins.has(s.id), title = pinned ? '取消星标' : '添加星标';
  return `<article class="shortcut" data-card="${e(s.id)}" title="${e(s.name + ' · ' + domain(s))}">
    ${linkTo(s,content,'launch')}
    <button data-pin="${e(s.id)}" aria-pressed="${pinned}" title="${title}" aria-label="${title} · ${e(s.name)}">${icon('star')}</button>
    <button class="more" data-service="${e(s.id)}" aria-label="查看 ${e(s.name)} 详情" title="查看详情">${icon('info')}</button>
  </article>`;
}
function gardenGroup(key, entries) {
  const items = entries.filter(item => item.scope === key);
  if (!items.length) return '';
  const areas = new Set(items.map(s=>devices.get(s.owner)?.site));
  const siteName = areas.size === 1 ? groups.get([...areas][0])?.name : '';
  return `<section class="zone ${key}"><h2>${scopeName[key]}${siteName ? `<small>${e(siteName)}</small>` : ''}</h2>
    <div class="launchers">${items.map(gardenCard).join('')}</div></section>`;
}
function homeView() {
  if (editor && !services.size && !query) return welcome();
  const list = serviceList();
  const results = query ? [...devices.values()].filter(deviceMatches) : [];
  const entries = list.length ? `<div class="zones">${gardenGroup('lan',list)}${gardenGroup('private',list)}</div>` :
    results.length ? '' : empty(query ? '没有匹配的服务或设备' : scope==='pinned' ? '暂无星标' : '暂无入口');
  return entries + (results.length ? caption('匹配的设备','') + directoryRows(results) : '');
}
