function directoryRows(rows) {
  return `<div class="list">${rows.map(d => `<div class="address">
    <button class="item-head" data-device="${e(d.id)}">${deviceMark(d)}<span><strong>${e(d.name)}</strong>
      <small>${dot(d)}${presence(d)} · ${directions[d.mode]}</small></span></button>
    <div class="addresses">${[d.lan,d.ip,d.v6].filter(Boolean).map(copyButton).join('') || '<span class="muted">尚无地址</span>'}</div>
    <button class="locate" data-locate="${e(d.id)}" aria-label="在图中定位 ${e(d.name)}" title="在图中定位">${icon('mesh')}</button>
  </div>`).join('')}</div>`;
}
function directoryView() {
  const sections = grouped([...devices.values()].filter(deviceMatches));
  const entries = [...services.values()].filter(serviceMatches);
  if (!sections.length && !entries.length) return empty('没有匹配的服务或设备');
  const deviceList = sections.map(g => caption(g.name,'',chip(g.members.length+' 台')) + directoryRows(g.members)).join('');
  const serviceList = !entries.length ? '' : caption('服务地址','') +
    `<div class="list">${entries.map(s=>`<div class="address">
      <button class="item-head" data-service="${e(s.id)}">${serviceMark(s)}<span><strong>${e(s.name)}</strong><small>${e(editor?scopeName[s.scope]:health(s))}</small></span></button>
      <div class="addresses">${[s.url,s.route?.ip,s.route?.v6].filter(Boolean).map(copyButton).join('') || '未登记'}</div>
      ${hasPath(s) ? `<button class="locate" data-path="${e(s.id)}" aria-label="查看 ${e(s.name)} 的访问路径">${icon('route')}</button>`
        : `<button class="inline" data-edit="${e(s.id)}" aria-label="编辑 ${e(s.name)}">编辑</button>`}
    </div>`).join('')}</div>`;
  return deviceList + serviceList;
}
