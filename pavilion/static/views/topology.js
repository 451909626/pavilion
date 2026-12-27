// Each site is an independent group. The two rails leave the centre free for observed edges.
const mapPages = ['network','services','paths'];
const mapTabs = [['network','设备拓扑'],['services','服务拓扑'],['paths','访问路径']];
function diagramSize() {
  const width = $('.shell').clientWidth;
  const available = width - (page === 'network' && width >= 1060 ? 337 : 0);
  const w = Math.round(Math.max(350, Math.min(available - 24, page === 'network' ? 850 : 1040)));
  return {w, small:w<565};
}
function svgText(x,y,text,size,cls='name',align='start',max=Infinity) {
  const chars = [...String(text ?? '')];
  let length = 0, value = '';
  for (const letter of chars) {
    length += /[^\x00-\xff]/.test(letter) ? size : size * .62;
    if (length > max - size * .25) { value = value.slice(0,-1)+'…'; break; }
    value += letter;
  }
  return `<text x="${x}" y="${y}" class="${cls}" font-size="${size}" text-anchor="${align}">${e(value)}</text>`;
}
const glyph = (name,x,y,s,cls='') =>
  `<g class="${cls}" transform="translate(${x} ${y}) scale(${s/24})" ${strokes}>${symbol(name)}</g>`;
const box = (x,y,w,h,r,cls) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
function graph(w,h,title,markup) {
  return `<svg id="graph" viewBox="0 0 ${w} ${h}" width="${w}" role="group" aria-label="${e(title)}"
    xmlns="http://www.w3.org/2000/svg"><title>${e(title)}</title>${box(0,0,w,h,12,'canvas')}${markup}</svg>`;
}
function layout({w,small}) {
  const panel = Math.floor(w*(small?.395:.355));
  const step = small ? 58 : 64, head = small ? 35 : 40;
  const rails = [[],[]], heights = [0,0], points = new Map();
  const sections = grouped([...devices.values()]);
  for (const group of sections) {
    const side = group.side ? Number(group.side==='right') : Number(heights[0] > heights[1]);
    const height = head + group.members.length*step + 5;
    rails[side].push({group,height});
    heights[side] += height+12;
  }
  // If everything landed on the same side (e.g. a single site), use the spare space for labels.
  const single = !rails[0].length || !rails[1].length;
  const panelWidth = single ? Math.round(w*.74) : panel;
  const h = Math.max(heights[0],heights[1],90);
  let background = '';
  rails.forEach((rail,side) => {
    const x = side ? w-panelWidth : 0;
    let y = 6 + Math.floor((h-heights[side])/2);
    for (const {group:g,height} of rail) {
      const offset = x + (small ? 10 : 15);
      background += box(x,y,panelWidth,height,16,'site-box') +
        glyph(g.icon||'mesh',offset,y+11,small?14:17,'site-mark') +
        svgText(offset+(small?19:24),y+(small?23:25),g.name,small?11.5:14,'site-label','start',panelWidth-(small?36:56));
      g.members.forEach((d,i) => {
        const cx = side ? x + (small?20:32) : panelWidth - (small?20:32);
        const cy = y + head + step*i + step/2 - 6;
        points.set(d.id, {d,side,x:cx,y:cy,width:panelWidth,edge:x,step,small});
      });
      y+=height+12;
    }
  });
  return {points,h,background,gap:w-2*panelWidth,single};
}
function drawDevice({d,x,y,side,width,edge,step,small}) {
  const r = small ? 13 : 18;
  const dir = side ? 1 : -1;
  const textX = x+dir*(r+(small?6:11)), align = side?'start':'end';
  const max = width - Math.abs(textX - (edge + (side?0:width))) - (small ? 5 : 12);
  const tone = d.mode==='outbound' ? 'outbound' : ['server','cloud'].includes(d.icon)?'server':'native';
  const presenceClass = d.online===true ? 'online' : d.online===false ? 'offline':'unknown';
  const name = d.name + ' · ' + presence(d) + ' · ' + directions[d.mode];
  return `<g class="node ${tone} ${presenceClass} ${deviceMatches(d)?'':'filtered'}"
    role="button" tabindex="0" data-node="${e(d.id)}" aria-label="${e(name)}">
    <title>${e(name)}</title>
    ${box(edge+3,y-step/2+6,width-6,step-2,10,'hit')}
    ${tone==='server' ? `<path class="device-body" d="M${x-r*1.12} ${y}L${x-r*.56} ${y-r}H${x+r*.56}L${x+r*1.12} ${y}L${x+r*.56} ${y+r}H${x-r*.56}Z"/>`
      : box(x-r,y-r,r*2,r*2,tone==='outbound'?r:small?9:12,'device-body')}
    ${glyph(d.icon||'desktop',x-r*.61,y-r*.61,r*1.22,'device-icon')}
    <circle class="lamp" cx="${x+r*.81}" cy="${y-r*.8}" r="${small?3.5:4.5}"/>
    ${svgText(textX,y-1,d.name,small?11:14,'name',align,max)}
    ${svgText(textX,y+(small?12:15),d.ip||d.lan||d.v6||'未登记',small?9:11.5,'ip',align,max)}
    ${d.mode==='unknown' ? svgText(x,y+r+11,'?',11,'sub','middle') :
      `<g transform="translate(${x} ${y+r+7}) scale(${-dir} 1)">${glyph(d.mode,-7.5,-7.5,15,'direction')}</g>`}
    </g>`;
}
function wire(a,b,available,index) {
  const start = a.x, end = b.x;
  if (a.side !== b.side) {
    const bend = (end-start)*.52;
    return `M${start} ${a.y}C${start+bend} ${a.y} ${end-bend} ${b.y} ${end} ${b.y}`;
  }
  const span = Math.min(available*.46, Math.abs(a.y-b.y)*.25+14+(index%4)*4);
  const reach = (a.side ? -1 : 1) * ((a.small ? 20 : 32)+span)*1.32;
  return `M${start} ${a.y}C${start+reach} ${a.y} ${end+reach} ${b.y} ${end} ${b.y}`;
}
function drawEdges(points,space) {
  const all = [...visiblePairs(), ...(site.links || []).map(l=>({a:l.from,b:l.to,mode:'static',label:l.label}))];
  return all.map((p,i) => {
    const a = points.get(p.a), b = points.get(p.b);
    if (!a || !b) return '';
    const path = wire(a,b,space,i);
    const desc = [a.d.name,b.d.name,p.label || pairLabel(p),...(p.reports||[]).map(r=>deviceName(r.from)+' '+utc(r.at))].join(' · ');
    const attr = p.id ? `role="button" data-pair="${e(p.id)}" tabindex="0"` : '';
    return `<g class="wire ${p.mode} ${p.probe?'probe':''}" data-a="${e(p.a)}" data-b="${e(p.b)}" ${attr} aria-label="${e(desc)}">
      <title>${e(desc)}</title><path class="touch" d="${path}"/><path class="trace" d="${path}"/></g>`;
  }).join('');
}
function mapInfo() {
  const d = devices.get(selected);
  if (!d) return `<h2>建连方向</h2><p><b>↔ 双向</b>　允许双方发起连接。</p>
    <p><b>→ 仅出站</b>　可向获准资源发起连接并接收响应，对端无法反向发起。</p>
    <p class="muted">方框是逻辑站点，只表示归属，不代表物理位置或网段。${editor?'设备和连线来自导入的配置。':'实线和虚线是观测到的活动连接。紫色虚线是登记的私网，属于配置，不表示当前有流量。'}</p>
    <p class="muted">选择设备查看地址、关联服务和连接。</p>
    ${(site.links||[]).map(l=>`<p class="mode static"><i></i>${e(l.label)}</p>`).join('')}`;
  const peers = visiblePairs().filter(p=>p.a===d.id||p.b===d.id);
  return `<div class="spread">${deviceMark(d)}<button data-clear aria-label="清除选择">${icon('close')}</button></div>
    <h2>${e(d.name)}</h2><p>${e(groupName(d))} · ${presence(d)} · ${directions[d.mode]}</p>
    ${[d.ip,d.lan,d.v6].filter(Boolean).map(copyButton).join('')}
    <dl>${row('连接',peers.map(p=>deviceLink(p.a===d.id?p.b:p.a)+' '+e(modes[p.mode])).join('<br>'))}
    ${row('服务',[...services.values()].filter(s=>s.owner===d.id).map(serviceLink).join('、'))}</dl>
    <button class="secondary" data-device="${e(d.id)}">设备详情 ${icon('arrow')}</button>`;
}
function networkView() {
  if (!devices.size) return empty('当前没有登记或观测到的设备');
  const size = diagramSize();
  const {points,h,background,gap,single} = layout(size);
  const svg = graph(size.w,h,'设备拓扑',background+
    drawEdges(points,single?size.w*.45:gap)+[...points.values()].map(drawDevice).join(''));
  const found = [...devices.values()].filter(deviceMatches).length;
  return `<div class="legend"><span class="legend-name">设备</span><span class="kind peer"><i></i>对等客户端</span>
    <span class="kind host"><i></i>云主机 / 服务器</span><span class="kind out"><i></i>仅出站</span><span class="kind gone"><i></i>离线或未知</span>
    ${editor?'':`<span class="rule"></span><span class="legend-name">连线</span>
    <span class="mode direct"><i></i>直连</span><span class="mode derp"><i></i>中继</span>
    <span class="mode probe"><i></i>含采集</span>`}
    ${site.links?.length?'<span class="mode static"><i></i>登记私网</span>':''}
    ${editor?'':probeToggle()}</div>
    ${query?`<p class="muted legend-note">匹配 ${found} 台设备</p>`:''}
    <div class="map-layout"><div class="drawing">${svg}</div><aside id="inspector">${mapInfo()}</aside></div>`;
}
function highlightNode(id) {
  const active = new Set([id]);
  for (const edge of $$('#graph .wire')) {
    const {a,b} = edge.dataset;
    const linked = a===id || b===id;
    if (linked) { active.add(a); active.add(b); }
    edge.classList.toggle('dim',Boolean(id) && !linked);
    edge.classList.toggle('related',linked);
  }
  for (const n of $$('#graph .node')) {
    n.classList.toggle('dim',Boolean(id) && !active.has(n.dataset.node));
    n.classList.toggle('chosen',n.dataset.node===id);
    n.setAttribute('aria-pressed',String(n.dataset.node===selected));
  }
}

function servicesView() {
  const list = [...services.values()].filter(s=>hasPath(s) && serviceMatches(s));
  if (!list.length) return empty('没有匹配的服务');
  const {w,small} = diagramSize();
  const first = Math.round(w*(small?.40:.33)), second = Math.round(w*(small?.34:.31));
  const arrow = small ? 17:40, right = first + second + arrow*2;
  const height = small?78:88;
  const head = (x,name) => svgText(x,22,name,small?11:13,'site-label');
  let body = head(7,'服务地址')+head(first+arrow+6,'入口设备')+head(right+3,small?'路径':'已登记的下游');
  list.forEach((s,i) => {
    const y = 37+i*height, cy = y+(height-12)/2;
    const nameSize = small?11:14, subSize = small?9:12;
    const dest = canTrace(s) ? s.steps?.at(-1) : null;
    const target = s.owner && devices.get(s.owner);
    const edge = (x) => glyph('arrow',x+arrow*.17,cy-arrow*.33,arrow*.66,'site-mark');
    const attrs = (key,id,label) => `role="button" aria-label="${e(label)}" tabindex="0" data-${key}="${e(id)}"`;
    body+=`<g ${attrs('service',s.id,s.name)}>
      ${box(1,y,first-2,height-12,16,'svc')}
      ${svgText(12,cy-4,s.name,nameSize,'name','start',first-19)}
      ${svgText(12,cy+14,s.route?.ip || domain(s),subSize,'ip','start',first-16)}</g>
      ${s.owner?edge(first):''}
      <g ${target?attrs('device',s.owner,target.name):''}>
      ${box(first+arrow,y,second,height-12,10,'site-box')}
      ${svgText(first+arrow+9,cy-4,target?.name || '未确认',nameSize,'name','start',second-14)}
      ${svgText(first+arrow+9,cy+14,health(s),subSize,'sub','start',second-14)}</g>
      ${dest?edge(first+arrow+second):''}
      <g ${attrs('path',s.id,'查看 '+s.name+' 的路径')}>
      ${box(right,y,w-right-2,height-12,8,'route-bg')}
      ${svgText(right+6,cy-4,small?'查看':dest?.name || (canTrace(s)?'未登记':'待核对'),nameSize,'site-label','start',w-right-10)}
      ${svgText(right+6,cy+14,small?'路径 →':'查看路径 →',subSize,'sub','start',w-right-8)}</g>`;
  });
  return `<p class="muted">${editor?'这里列出已登记主机或路径的入口。':'点击入口查看地址和双栈路由。没有观测数据时展示配置记录。'}</p>
    <div class="drawing">${graph(w,39+height*list.length,'服务拓扑',body)}</div>`;
}
function pathsView() {
  const list = [...services.values()].filter(s=>hasPath(s) && serviceMatches(s));
  const s = list.find(item=>item.id===pathId) || list[0];
  if (!s) return empty('没有匹配的服务');
  pathId = s.id;
  const step = (name,detail,id) => `<li><strong>${e(name)}</strong>${id?deviceLink(id):''}<p>${e(detail)}</p></li>`;
  const path = canTrace(s) ? (s.steps||[]).map(item=>step(item.name,item.detail,item.device)).join('')
    : '<li class="warning">观测结果与配置不匹配，暂不展示内部转发步骤。</li>';
  return segment(list.map(item=>[item.id,item.name]),'path',s.id) +
    `<div class="path-info"><div>${caption(s.name,health(s))}
      <ol class="steps">${step('发起访问',s.scope==='lan'?'局域网内的客户端':'已授权的私域客户端')}
      ${step('服务地址',s.url || domain(s))}${s.owner?step(s.route?'观测入口':'登记入口',groupName(devices.get(s.owner)),s.owner):''}
      ${path}</ol></div><aside>${serviceDetails(s,true)}</aside></div>`;
}
let swatch;
function plainColor(value) {
  // Mixed colours compute to color(srgb ...). Many SVG readers only know hex and rgb().
  if (!/^(color|lab|lch|oklab|oklch)\(/.test(value)) return value;
  swatch ??= document.createElement('canvas').getContext('2d');
  if (!swatch) return value;
  swatch.fillStyle = '#000';
  swatch.fillStyle = value;
  return swatch.fillStyle;
}
function exportDiagram() {
  const source = $('#graph');
  if (!source) return;
  const clone = source.cloneNode(true);
  const originals = [source,...source.querySelectorAll('*')];
  [clone,...clone.querySelectorAll('*')].forEach((el,i) => {
    const style = getComputedStyle(originals[i]);
    for (const name of ['fill','stroke','stroke-width','stroke-dasharray','stroke-linecap','stroke-linejoin',
                        'opacity','font-family','font-weight','font-size','text-anchor','color']) {
      const value = style.getPropertyValue(name);
      if (value && (i===0 || value !== getComputedStyle(originals[i].parentElement).getPropertyValue(name))) el.setAttribute(name,plainColor(value));
    }
    for (const name of el.getAttributeNames()) {
      if (/^(data-|aria-|role|tabindex|class|id)/.test(name)) el.removeAttribute(name);
    }
  });
  clone.setAttribute('height',source.viewBox.baseVal.height);
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], {type:'image/svg+xml'}));
  const a = document.createElement('a');
  a.href=url; a.download='pavilion-'+page+'.svg'; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),3000);
}
