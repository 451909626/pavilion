function probeToggle() {
  const count = [...pairs.values()].filter(p=>p.probe).length;
  return count || hideProbe ? `<label class="toggle"><input id="probe" type="checkbox" ${hideProbe?'checked':''}>隐藏含采集的链路 · ${count}</label>` : '';
}
function pairLabel(p) {
  return modes[p.mode] + (p.probe ? ' · 含采集' : '');
}
function activityView() {
  if (!sample) return empty(live ? '等待观测数据' : '当前页面尚未接入观测数据');
  const items = visiblePairs().filter(p => deviceMatches(devices.get(p.a)) ||
    deviceMatches(devices.get(p.b)) || matches(pairLabel(p)));
  const sources = Object.entries(sample.sources);
  const online = sources.filter(([,v])=>v).length;
  const sourceList = sources.map(([id, data]) => {
    const status = data ? utc(data.at).slice(11) : sample.pending?.includes(id) ? '等待中' : '未收到';
    return `<span class="source">${deviceLink(id)}<small>${e(status)}</small></span>`;
  }).join('');
  const rows = items.map(p => `<div class="pair-row">
    <div>${deviceLink(p.a)}<span class="connector">—</span>${deviceLink(p.b)}</div>
    <div class="mode ${p.mode}"><i></i>${e(pairLabel(p))}</div>
    <button class="inline" data-pair="${e(p.id)}">${p.reports.length} 处观测 ${icon('arrow')}</button>
  </div>`).join('');
  return caption('活动连接 · '+items.length,'同一对设备的连接合并显示，点击观测数可查看来源和时间。',probeToggle()) +
    (rows ? `<div class="list">${rows}</div>` : empty('当前没有匹配的活动连接')) +
    caption('观测点 · '+online+' / '+sources.length,'未部署观测点的设备之间，可能仍有其他连接。') +
    `<div class="sources">${sourceList}</div>`;
}
