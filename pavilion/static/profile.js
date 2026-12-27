// The build inlines the same site-v1.schema.json used by the Python reader.
// Only the fixed local definitions below are resolvable. No input supplies rules.
const networkFields = Object.keys(siteSchema.properties.network.properties);
const profileLimit = 1024 * 1024;
const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const patterns = new Map();
function matchesRule(value, pattern) {
  if (!patterns.has(pattern)) patterns.set(pattern,new RegExp(pattern,'u'));
  return patterns.get(pattern).test(value);
}
function checkField(value, rule, path) {
  if (rule.$ref) rule = siteSchema.$defs[rule.$ref.split('/').pop()];
  function require(ok, reason) {
    if (!ok) throw Error(`${path} ${reason}`);
  }
  if (rule.enum) return require(rule.enum.includes(value),'取值不在允许范围内。');
  if (rule.type === 'object') {
    require(isRecord(value),'应为对象。');
    for (const key of rule.required || []) require(has(value,key),`缺少 ${key}。`);
    for (const [key, child] of Object.entries(value)) {
      require(has(rule.properties,key),`含有不支持的字段 ${key}。`);
      checkField(child,rule.properties[key],path+'.'+key);
    }
  } else if (rule.type === 'array') {
    require(Array.isArray(value),'应为数组。');
    value.forEach((child,i)=>checkField(child,rule.items,`${path}[${i}]`));
  } else if (rule.type === 'integer') {
    require(Number.isInteger(value),'应为整数。');
    if (has(rule,'const')) require(value===rule.const,'版本不受支持。');
    if (has(rule,'minimum')) require(value>=rule.minimum && value<=rule.maximum,
      `应在 ${rule.minimum} 至 ${rule.maximum} 之间。`);
  } else if (rule.type === 'boolean') {
    require(typeof value==='boolean','应为 true 或 false。');
  } else if (rule.type === 'string' || Array.isArray(rule.type)) {
    if (value===null && Array.isArray(rule.type) && rule.type.includes('null')) return;
    require(typeof value==='string' && [...value].length <= (rule.maxLength ?? 2048),'文本格式或长度有误。');
    require(matchesRule(value,rule.pattern),'格式有误。');
  } else throw Error('内置配置规范有误。');
}

function validAddress(value) {
  if (typeof value!=='string' || !matchesRule(value,siteSchema.$defs.url.pattern)) return false;
  try {
    const u = new URL(value);
    const host=value.split('/')[2].split(':')[0];
    if (/^(?:[0-9]+\.){3}[0-9]+\.?$/.test(host) && host.replace(/\.$/,'')!==u.hostname) return false;
    return Boolean(u.hostname) && !u.username && !u.password && u.port!=='0';
  } catch { return false; }
}

// Keep topology optional in the file and flat in the existing view model.
function siteDocument(profile, appearance) {
  const doc = {version:1, ...profile};
  const network = {};
  for (const key of networkFields) {
    if (has(doc,key)) { network[key]=doc[key]; delete doc[key]; }
  }
  if (appearance && Object.keys(appearance).length) doc.appearance=appearance;
  if (Object.keys(network).length) doc.network=network;
  return doc;
}

function readProfile(raw) {
  if (!isRecord(raw)) throw Error('请选择兰亭主页配置文件。');
  let doc = raw;
  if (!has(raw,'version')) {
    if (has(raw,'demo') && raw.demo!==false) throw Error('演示数据仅作预览，请导入个人配置。');
    if (has(raw,'appearance') || has(raw,'network')) throw Error('新版配置需要填写 version。');
    const {demo,...legacy} = raw;
    doc = siteDocument(legacy);
  } else if (raw.version!==1) throw Error('不支持此配置版本。当前支持 v1 和旧版站点配置。');
  checkField(doc,siteSchema,'配置');
  const {sites=[],devices=[],links=[]} = doc.network || {};
  const unique = (items,name) => {
    const ids = new Set();
    for (const {id} of items) {
      if (ids.has(id)) throw Error(`${name}存在重复标识 ${id}。`);
      ids.add(id);
    }
    return ids;
  };
  const siteIds=unique(sites,'站点'), deviceIds=unique(devices,'设备');
  unique(doc.services || [],'入口');
  for (const d of devices) {
    if (d.site && !siteIds.has(d.site)) throw Error(`设备 ${d.id} 引用了未知站点 ${d.site}。`);
  }
  for (const s of doc.services || []) {
    if (s.url && !validAddress(s.url)) throw Error(`入口 ${s.id} 的地址无效。`);
    for (const id of [s.host,...(s.steps || []).map(step=>step.device)]) {
      if (id && !deviceIds.has(id)) throw Error(`入口 ${s.id} 引用了未知设备 ${id}。`);
    }
  }
  for (const link of links) {
    if (!deviceIds.has(link.from) || !deviceIds.has(link.to) || link.from===link.to)
      throw Error('连接的两端须为已登记的不同设备。');
  }
  return doc;
}

function encodeProfile(doc) {
  const pretty = JSON.stringify(doc,null,2)+'\n';
  if (new TextEncoder().encode(pretty).length<=profileLimit) return pretty;
  const compact = JSON.stringify(doc);
  if (new TextEncoder().encode(compact).length>profileLimit) throw Error('配置文件不能超过 1 MiB。');
  return compact;
}
