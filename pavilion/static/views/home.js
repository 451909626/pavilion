// The scroll itself lives in scene.js and persists. This only writes the words laid over it.
function homeMast() {
  const known = [...devices.values()].filter(d=>typeof d.online === 'boolean');
  const online = known.filter(d=>d.online).length;
  const stat = (url,n,label) => `<a href="#${url}"><strong>${n}</strong>${label}</a>`;
  const blank = !services.size && !devices.size;
  return `<section class="hero"><div class="hero-text"><h1>${e(site.title)}</h1>
      ${blank ? `<p class="lead">${editor ? '群贤未至，先置一席。添一处常去的地方，这里便是你的兰亭。' : '这里还没有登记入口。'}</p>`
        : `<div class="stats">${stat(available('services')?'services':'directory',services.size,'个服务')}${devices.size ? stat('network',devices.size,'台设备') : ''}
      ${groups.size ? stat('directory',grouped([...devices.values()]).filter(g=>g.id).length,'个站点') : ''}</div>`}
      ${sample ? `<a class="summary" href="#activity"><span class="dot ${online ? 'on' : ''}"></span>${online} 台在线${known.length!==devices.size?' · '+(devices.size-known.length)+' 台未知':''}　${pairs.size} 对活动连接 ${icon('arrow')}</a>` : ''}
    </div></section>`;
}
function serviceCard(s) {
  const pinned = pins.has(s.id);
  const note = s.owner ? groupName(devices.get(s.owner)) : health(s);
  const content = `${serviceMark(s)}<span class="card-name"><strong>${e(s.name)}</strong><code>${e(domain(s))}</code></span>`;
  const warn = s.route && (s.route.state !== 'ok' || (s.host && s.host !== s.owner));
  return `<article class="shortcut" data-card="${e(s.id)}">
    ${linkTo(s,content,'launch')}
    <button class="star" data-pin="${e(s.id)}" aria-pressed="${pinned}" aria-label="${pinned?'取消星标':'添加星标'} · ${e(s.name)}" title="${pinned?'取消星标':'添加星标'}">${icon('star')}</button>
    <div class="card-foot">
      <span class="scope">${icon(s.scope==='lan'?'house':'lock')}${scopeName[s.scope]}</span>
      <span class="origin ${warn?'warning':''}">${e(warn ? (s.owner?'主机已变化':health(s)) : note)}</span>
      <button class="more" data-service="${e(s.id)}" aria-label="查看 ${e(s.name)} 详情" title="查看详情">${icon('info')}</button>
    </div></article>`;
}
function homeView() {
  if (editor && !services.size && !query) return welcome();
  const entries = serviceList();
  const results = query ? [...devices.values()].filter(deviceMatches) : [];
  return caption(query ? '匹配的服务' : '快捷入口','',`<span class="muted count">${entries.length} 项</span>`) +
    (entries.length ? `<div class="cards">${entries.map(serviceCard).join('')}</div>` :
      empty(query ? '没有匹配的服务' : scope === 'pinned' ? '点亮入口上的星标，将它固定在最前面。' : '这里还没有登记入口。')) +
    (results.length ? caption('匹配的设备','') + directoryRows(results) : '');
}
