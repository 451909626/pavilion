// Static configuration describes intent. A sample only adds observations.
const boot = JSON.parse(document.getElementById('bootstrap').textContent);
const {live, editor} = boot;
let site = boot.site;
const groups = new Map((site.sites || []).map(g => [g.id, g]));
const modes = {direct:'直连', derp:'DERP 中继', peer:'节点中继', mixed:'观测不一致', unknown:'方式未知'};
const states = {ok:'双栈一致', missing:'未见主路由', partial:'单栈路由', split:'路由不一致', absent:'未见 DNS'};
const directions = {both:'双向建连', outbound:'仅可出站', unknown:'方向未知'};
const scopeName = {lan:'局域网', private:'私域'};
const has = (obj, key) => Object.hasOwn(obj, key);
const groupName = d => groups.get(d?.site)?.name || '待分组';
const presence = d => d.online === true ? '在线' : d.online === false ? '离线' : '状态未知';
const dns = item => site.suffix ? item.id + '.' + site.suffix : item.id;
const utc = stamp => new Date(stamp * 1000).toISOString().slice(0,19).replace('T',' ') + ' UTC';
// A hosted portable page can share its origin with a personal live homepage.
const storagePrefix = editor === 'portable' && /^https?:$/.test(location.protocol)
  ? 'pavilion:portable:' : 'pavilion:';
const pref = key => storagePrefix + site.id + ':' + key;
function preference(key, fallback) {
  try {
    const value = localStorage.getItem(pref(key));
    return value === null ? fallback : JSON.parse(value);
  } catch { return fallback; }
}
function remember(key, value) {
  try { localStorage.setItem(pref(key), JSON.stringify(value)); return true; }
  catch { return false; }
}
const initialPins = (site.services || []).filter(s => s.pinned).map(s => s.id);
const saved = preference('pins', initialPins);
const pins = new Set(Array.isArray(saved) ? saved : initialPins);
let sample = boot.status;
let devices, services, pairs;
let page = 'home', scope = 'all', query = '', selected = '', pathId = '';
let hideProbe = preference('hide-probe', false) === true;

function updateModel(data) {
  sample = data;
  devices = new Map();
  services = new Map();
  const observed = data?.nodes || {}, routes = data?.services || {};
  for (const d of site.devices || []) {
    devices.set(d.id, {mode:'unknown', ...d, ...(has(observed,d.id) ? observed[d.id] : {})});
  }
  for (const [id, node] of Object.entries(observed)) {
    if (!devices.has(id)) devices.set(id, {id, name:id, icon:'desktop', mode:'unknown', ...node});
  }
  for (const s of site.services || []) {
    const route = s.tracked && data ? (has(routes,s.id) ? routes[s.id] : {state:'absent'}) : null;
    const owner = route ? (route.state === 'ok' ? route.owner : null) : s.host;
    services.set(s.id, {...s, route, owner});
  }
  for (const [id, route] of Object.entries(routes)) {
    if (!services.has(id)) {
      services.set(id, {id, name:id, scope:'private', tracked:true, route,
                        owner:route.state === 'ok' ? route.owner : null});
    }
  }
  pairs = new Map();
  const observations = data?.sources || {};
  for (const [from, record] of Object.entries(observations)) {
    if (!record || !devices.has(from)) continue;
    for (const [to, mode] of Object.entries(record.peers)) {
      if (from === to || !devices.has(to)) continue;
      const [a, b] = [from, to].sort(), id = a + '/' + b;
      const probe = (from === data.collector || to === data.collector)
        && has(observations,from) && has(observations,to);
      if (!pairs.has(id)) pairs.set(id, {id,a,b,mode,probe,reports:[]});
      const pair = pairs.get(id);
      if (mode !== pair.mode) pair.mode = 'mixed';
      pair.reports.push({from,mode,at:record.at});
    }
  }
}
const deviceName = id => devices.get(id)?.name || id || '未指定';
const domain = s => s.url ? new URL(s.url).host : (s.tracked ? dns(s) : s.id);
const canTrace = s => !s.route || Boolean(s.owner && s.host === s.owner);
const hasPath = s => !editor || Boolean(s.owner || s.steps?.length);
const health = s => s.route ? states[s.route.state] : (s.tracked ? '暂无观测' : '配置记录');
const visiblePairs = () => [...pairs.values()].filter(p => !hideProbe || !p.probe);
const normalized = value => String(value ?? '').normalize('NFKC').toLowerCase();
const matches = (...values) => !query || normalized(values.flat().filter(Boolean).join(' ')).includes(query);
function deviceMatches(d) {
  return matches(d.id, d.name, d.lan, d.ip, d.v6, d.os, d.tags || [], d.access,
                 directions[d.mode], presence(d), groupName(d), dns(d));
}
function serviceMatches(s) {
  return matches(s.id, s.name, s.url, domain(s), s.route?.ip, s.route?.v6,
                 s.owner, s.owner && deviceName(s.owner), scopeName[s.scope], s.description,
                 s.owner && groupName(devices.get(s.owner)), health(s));
}
function serviceList() {
  return [...services.values()].filter(s => serviceMatches(s) &&
    (scope === 'all' || (scope === 'pinned' ? pins.has(s.id) : scope === s.scope)))
    .sort((a,b) => Number(pins.has(b.id)) - Number(pins.has(a.id)));
}
function grouped(list) {
  const map = new Map([...groups].map(([id,g]) => [id, {...g, members:[]}]));
  map.set(null, {id:null, name:'待分组', icon:'mesh', members:[]});
  for (const d of list) (map.get(d.site) || map.get(null)).members.push(d);
  return [...map.values()].filter(g => g.members.length);
}
updateModel(sample);
