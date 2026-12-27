const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const e = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const empty = text => `<div class="empty">${icon('search')}<span>${e(text)}</span></div>`;
const chip = (label, kind='') => `<span class="chip ${kind}">${e(label)}</span>`;
const dot = d => `<span class="dot ${d.online === true ? 'on' : d.online === false ? 'off' : ''}" title="${presence(d)}"></span>`;
const deviceLink = id => `<button class="inline" data-device="${e(id)}">${e(deviceName(id))}</button>`;
const serviceLink = s => `<button class="inline" data-service="${e(s.id)}">${e(s.name)}</button>`;
const copyButton = value => `<button class="copy" title="复制地址" data-copy="${e(value)}"><code>${e(value)}</code>${icon('copy')}</button>`;
const row = (label, value) => value ? `<div class="fact"><dt>${e(label)}</dt><dd>${value}</dd></div>` : '';
const deviceMark = d => `<span class="mark ${d.mode === 'outbound' ? 'gold' : d.icon === 'server' || d.icon === 'cloud' ? 'blue' : ''}">${icon(d.icon || 'desktop')}</span>`;
const serviceMark = s => `<span class="mark tone-${['folder','router','terminal','pulse','book','house','mesh','branch','server','globe'].includes(s.icon) ? s.icon : 'app'}">${icon(s.icon)}</span>`;
function segment(entries, attr, selectedId) {
  return `<div class="segmented">${entries.map(([id,title]) => `<button data-${attr}="${id}" aria-pressed="${selectedId===id}">${e(title)}</button>`).join('')}</div>`;
}
function linkTo(s, content, className='primary') {
  if (!s.url || site.demo) return `<button class="${className}" data-service="${e(s.id)}">${content}</button>`;
  // A registered topology endpoint can also host this live homepage.
  if (live && new URL(s.url).href===location.origin+'/') {
    return `<button class="${className}" data-page="network">${content}</button>`;
  }
  return `<a class="${className}" target="${editor==='extension'?'_self':'_blank'}" rel="noopener noreferrer" href="${e(s.url)}">${content}</a>`;
}
function caption(title, text, action='') {
  return `<div class="section"><div><h2>${e(title)}</h2>${text ? `<p>${e(text)}</p>` : ''}</div>${action}</div>`;
}
function detailHead(mark, name, lead, inline=false) {
  return `<div class="detail-head">${mark}<div><h2${inline?'':' id="detail-title"'}>${e(name)}</h2><p>${e(lead)}</p></div></div>`;
}
function serviceDetails(s, inline=false) {
  const r = s.route;
  const host = id => id ? deviceLink(id) : '未确认';
  const routing = ids => ids?.length ? ids.map(deviceLink).join('、') : '未见主路由';
  return detailHead(serviceMark(s),s.name,scopeName[s.scope] + (editor ? '' : ' · ' + health(s)),inline) +
    (s.description ? `<p>${e(s.description)}</p>` : '') +
    `<dl>${row('访问地址',s.url ? copyButton(s.url) : '')}
    ${row('配置主机', s.host ? host(s.host) : '')}
    ${row('观测主机', r ? host(s.owner) : '')}
    ${row('虚拟 IPv4',r?.ip && copyButton(r.ip))}${row('虚拟 IPv6',r?.v6 && copyButton(r.v6))}
    ${row('IPv4 主路由',r && routing(r.route4))}${row('IPv6 主路由',r && routing(r.route6))}</dl>
    ${s.tracked && !editor ? '<p class="muted">主路由只描述网络入口，应用和登录状态未探测。</p>' : ''}
    <div class="actions">${inline?'':hasPath(s)?`<button class="secondary" data-path="${e(s.id)}">${icon('route')}访问路径</button>`
      : `<button class="secondary" data-edit="${e(s.id)}">编辑入口</button>`}
    ${boot.poetry && !inline ? `<button class="secondary" data-detail-pin="${e(s.id)}">${icon('star')}${pins.has(s.id)?'取消星标':'添加星标'}</button>` : ''}
    ${s.url && !site.demo ? linkTo(s,'打开服务 '+icon('external')) : ''}</div>`;
}
function deviceDetails(d) {
  const hosted = [...services.values()].filter(s => s.owner === d.id);
  const peers = visiblePairs().filter(p => p.a===d.id || p.b===d.id);
  const other = p => p.a===d.id ? p.b : p.a;
  const capability = d.mode === 'outbound' ? '本机可以向获准资源发起连接并接收响应。对端无法通过此出站反向发起新连接。'
    : d.mode === 'both' ? '可以主动连接，也可接收连接。实际访问受授权、在线状态和端口限制。' : '未登记建连方向。';
  return detailHead(deviceMark(d), d.name, [groupName(d), d.os, presence(d)].filter(Boolean).join(' · ')) +
    `<div class="bundle">${chip(directions[d.mode],d.mode==='outbound'?'gold':'')}${d.access?chip(d.access):''}</div>
    <p>${e(capability)}</p>${d.description ? `<p>${e(d.description)}</p>` : ''}
    <dl>${row('设备标识',copyButton(d.id))}${row('局域网', d.lan && copyButton(d.lan))}
    ${row('IPv4', d.ip && copyButton(d.ip))}${row('IPv6', d.v6 && copyButton(d.v6))}
    ${row('域名',site.suffix && (d.ip || d.v6) && copyButton(dns(d)))}
    ${row('标签',e(d.tags?.join(' · ')))}${row('承载服务',hosted.map(serviceLink).join('、'))}
    ${row('活动连接',peers.map(p=>deviceLink(other(p))+' '+e(modes[p.mode])).join('<br>'))}</dl>
    <div class="actions"><button class="secondary" data-locate="${e(d.id)}">${icon('mesh')}在图中定位</button></div>`;
}
function pairDetails(p) {
  return detailHead(icon('branch'),deviceName(p.a)+' ↔ '+deviceName(p.b),modes[p.mode]) +
    `<dl>${p.reports.map(r => row(deviceName(r.from),e(modes[r.mode]+' · '+utc(r.at)))).join('')}</dl>
      <p>${p.probe?'这对设备之间的连接可能包含采集流量。':''}每一行表示一个观测点的报告，无法从中确定谁发起了连接。</p>`;
}
function notes() {
  if (editor) return detailHead(icon('info'),'数据说明','Pavilion · 兰亭') +
    `<p>${editor==='portable'?'入口只在当前页面中编辑。点击“另存个人主页”，把入口保存在下载的文件里。':'入口保存在当前浏览器的扩展存储里。卸载前请导出备份。'}</p>
    <p>搜索只查找你添加或导入的内容。兰亭不会扫描网络或探测服务。导出的配置包含地址和外观偏好，请妥善保管。</p>
    ${boot.poetry ? poetryNote : ''}`;
  const note = site.demo ? '这是虚构的演示网络，点击示例入口只会显示详情。'
    : live ? '页面可见时才会自动刷新。暂停后，仍可点刷新按钮手动更新。'
    : sample ? '这是生成页面时留存的快照，设备状态和路由不会自动更新。'
    : '当前使用本地配置，尚未接入网络状态。';
  const warning = $('#notice').textContent;
  const summary = live && (warning || (!sample ? '正在获取实时数据。' : sample.pending?.length ?
    '正在等待观测点返回数据。' : '已收到全部观测点的数据。'));
  return detailHead(icon('info'),'数据说明','Pavilion · 兰亭') +
    (summary ? `<p class="${warning?'warning':'muted'}">${e(summary)}</p>` : '') +
    `<p>${e(note)}</p><p>服务地址、逻辑站点、局域网地址、建连方向和内部路径来自配置。星标保存在当前浏览器中。</p>
    <p>这里只显示观测点看到的连接。隐藏采集链路时，同一对设备间的业务连接也会从图和列表中隐藏。</p>
    <p>即使设备在线、主路由正常，应用也可能无法访问。本页不会主动探测服务、登录系统，也不会读取第三方图标。</p>
    ${boot.poetry ? poetryNote : ''}
    ${sample ? `<dl>${row('采样时间',e(utc(sample.sampledAt)))}${row('出口节点',String(sample.exitOptions ?? 0))}
    ${row('子网路由',e(sample.subnetRoutes?.join('、') || '无'))}</dl>` : ''}`;
}
let detail = null;
function showDetail(type, id) {
  const renderers = {device:[devices,deviceDetails], service:[services,serviceDetails], pair:[pairs,pairDetails]};
  const item = renderers[type]?.[0].get(id);
  detail = {type,id};
  $('#inside').innerHTML = type === 'about' ? notes() : item ? renderers[type][1](item)
    : '<h2 id="detail-title">当前样本中没有这条记录</h2>';
  if (!$('#detail').open) $('#detail').showModal();
}
let toastTimeout;
function toast(text) {
  clearTimeout(toastTimeout);
  const box = $('#toast');
  ($('#studio').open ? $('#studio') : $('#detail').open ? $('#detail') : document.body).append(box);
  box.textContent = text;
  box.hidden = true;
  void box.offsetWidth;
  box.hidden = false;
  toastTimeout = setTimeout(() => { box.hidden = true; }, 2200);
}
async function copyText(btn) {
  try {
    await navigator.clipboard.writeText(btn.dataset.copy);
    toast('地址已复制');
    btn.classList.add('done');
    setTimeout(() => btn.classList.remove('done'), 1400);
  }
  catch {
    const range = document.createRange();
    range.selectNodeContents(btn.querySelector('code'));
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    toast('已选中地址，请手动复制');
  }
}
