// Only the portable file and the new-tab extension include this editor.
const portable = editor === 'portable';
const originalPage = portable ? document.documentElement.cloneNode(true) : null;
const localKey = 'pavilionSiteV1';
const edition = boot.poetry ? 'garden' : 'scroll';
let appearances = boot.appearance || {};

function withLook() {
  // Keep the other edition's preferences when switching between builds.
  return {...appearances,[edition]:look};
}
function profileWithPins() {
  return {...site,services:[...services.values()].map(({route,owner,...s})=>{
    if (pins.has(s.id) || has(s,'pinned')) s.pinned=pins.has(s.id);
    return s;
  })};
}
function useProfile(doc,restore=false) {
  const {version,network,appearance,...home} = doc;
  site = {...home,...network};
  appearances = appearance || {};
  if (restore && appearances[edition] && !(boot.poetry ? storedGarden() : storedLook()))
    importLook(appearances[edition]);
  groups.clear();
  for (const group of site.sites||[]) groups.set(group.id,group);
  pins.clear();
  for (const s of site.services||[]) if (s.pinned) pins.add(s.id);
  // Imported data wins over a preference that may belong to a different file of the same name.
  if (portable) remember('pins',[...pins]);
  updateModel(null);
  selected = pathId = query = $('#query').value = '';
  scope='all';
  if (restore && available(location.hash.slice(1))) page=location.hash.slice(1);
  if (!available(page)) return navigate('home');
  render();
}
async function saveProfile(doc) {
  if (!portable) await chrome.storage.local.set({[localKey]:doc});
  useProfile(doc);
}
function persistPins() {
  site = profileWithPins();
  const doc = siteDocument(site,appearances);
  chrome.storage.local.set({[localKey]:doc}).catch(editError);
}
function downloadFile(name,body,type) {
  const a = document.createElement('a');
  const url = URL.createObjectURL(new Blob([body],{type}));
  a.href=url;
  a.download=name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
}
function downloadHome() {
  const copy = originalPage.cloneNode(true);
  const data = {...boot,site:profileWithPins(),appearance:withLook()};
  copy.querySelector('#bootstrap').textContent = JSON.stringify(data)
    .replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026');
  downloadFile('pavilion-home.html','<!doctype html>\n'+copy.outerHTML,'text/html;charset=utf-8');
}
function welcome() {
  const slip = (name,mark) => `<li><span class="mark tone-${mark}">${icon(mark)}</span>${name}</li>`;
  return `<section class="welcome"><div><p class="eyebrow">列坐其次</p>
    <h2>先添几处常用入口</h2>
    <p><span>从一个局域网或私域地址开始，</span><span>也可导入已有站点配置。</span></p>
    <div class="actions"><button class="primary" data-add>${icon('plus')}添加入口</button>
      <button class="secondary" data-import>导入配置</button></div>
    <p>${portable?'添好后，点“另存个人主页”下载新文件。':'配置只保存在当前浏览器的扩展存储里。'}</p></div>
    <ul class="ghosts" aria-hidden="true">${slip('文件','folder')}${slip('路由','router')}${slip('文档','book')}</ul></section>`;
}
function panel(title,html) {
  $('#inside').innerHTML=`<h2 id="detail-title">${e(title)}</h2>${html}<p id="edit-error" class="warning" role="alert"></p>`;
  if (!$('#detail').open) $('#detail').showModal();
  $('#detail').scrollTop=0;
}
function manage() {
  const entries = [...services.values()].map(s=>`<div class="edit-row"><span>${e(s.name)}</span>
    <button class="inline" data-edit="${e(s.id)}">编辑</button></div>`).join('');
  panel('管理入口',`<p>${portable?'改动暂留在当前页面。另存后，请把新下载的文件设为主页。':'配置保存在当前浏览器，卸载扩展前请先导出备份。'}</p>
    <div class="actions"><button data-add class="primary">添加入口</button>
      <button data-title class="secondary">修改标题</button></div>
    <div class="edit-list">${entries}</div>
    <div class="actions"><button data-import class="secondary">导入配置</button>
      <button data-backup class="secondary">导出配置</button>
      ${portable?'<button data-savepage class="primary">另存个人主页</button>':''}</div>
    <p class="muted">导出包含入口、网络地址和外观偏好。请妥善保管，勿填写密码或密钥。</p>`);
}
function editService(id) {
  const item=services.get(id);
  const back=$('#detail').open?'data-manage':'data-close';
  panel(item?'编辑入口':'添加入口',`<div class="form-fields">
    <label>名称<input id="entry-name" maxlength="100" placeholder="例如，家庭存储" value="${e(item?.name)}"></label>
    <label>地址<input id="entry-url" type="url" placeholder="https://…" autocomplete="off" value="${e(item?.url)}"></label>
    <label>访问范围<select id="entry-scope"><option value="lan">局域网</option><option value="private" ${item?.scope==='private'?'selected':''}>私域</option></select></label>
    <label>图标<select id="entry-icon">${['app','folder','router','terminal','house','book','cloud','server','mesh','pulse','globe','branch'].map((k,i)=>
      `<option value="${k}" ${item?.icon===k?'selected':''}>${['应用','文件','路由器','终端','家庭','文档','云端','主机','拓扑','监控','网站','分支'][i]}</option>`).join('')}</select></label></div>
    <div class="actions"><button class="primary" data-apply="${e(id)}">保存入口</button>
      <button class="secondary" ${back}>返回</button>${item?`<button class="secondary" data-delete="${e(id)}">移除</button>`:''}</div>`);
  $('#entry-name').focus();
}
async function editAction(d) {
  if ('manage' in d) return manage();
  if ('add' in d || 'edit' in d) return editService(d.edit || '');
  if ('savepage' in d && portable) return downloadHome();
  if ('backup' in d) return downloadFile('site.json',encodeProfile(siteDocument(profileWithPins(),withLook())),'application/json');
  if ('import' in d) return $('#import-file').click();
  if ('title' in d) {
    panel('修改标题',`<div class="form-fields"><label>主页标题<input id="edit-title" value="${e(site.title)}" maxlength="60"></label></div>
    <div class="actions"><button data-rename class="primary">保存</button><button class="secondary" data-manage>返回</button></div>`);
    return;
  }
  const profile=profileWithPins();
  if ('rename' in d) {
    profile.title=$('#edit-title').value.trim();
    if (!profile.title) throw Error('请填写主页标题。');
  } else if ('apply' in d) {
    const name=$('#entry-name').value.trim(), url=$('#entry-url').value.trim();
    if (!name || !validAddress(url)) throw Error('请填写名称和完整的 HTTP(S) 地址，并去掉登录信息、查询参数和 # 片段。');
    const entry=profile.services.find(s=>s.id===d.apply) ||
      {id:'app-'+Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('')};
    Object.assign(entry,{name,url,scope:$('#entry-scope').value,icon:$('#entry-icon').value});
    if (!d.apply) profile.services.push(entry);
  } else if (d.delete) {
    if (!confirm('从个人主页移除这个入口？')) return;
    profile.services=profile.services.filter(s=>s.id!==d.delete);
  } else return;
  await saveProfile(readProfile(siteDocument(profile,appearances)));
  manage();
}
function editError(err) {
  if ($('#detail[open] #edit-error')) $('#edit-error').textContent=err.message || '设置未保存。';
  else toast(err.message || '无法读取或保存本地设置。');
}
function startEditor() {
  // Welcome and management share one chooser. Keep it out of downloaded copies.
  const picker=document.createElement('input');
  picker.type='file';
  picker.id='import-file';
  picker.accept='.json,application/json';
  picker.hidden=true;
  document.body.append(picker);
  document.addEventListener('click',ev=>{
    const button=ev.target.closest('[data-manage],[data-add],[data-edit],[data-savepage],[data-backup],[data-import],[data-title],[data-rename],[data-apply],[data-delete]');
    if (button) editAction(button.dataset).catch(editError);
  });
  picker.addEventListener('change',async ev=>{
    const file=ev.target.files[0];
    if (!file) return;
    ev.target.value='';
    try {
      if (file.size>profileLimit) throw Error('配置文件不能超过 1 MiB。');
      const doc=readProfile(JSON.parse(await file.text()));
      const settings=doc.appearance?.[edition];
      const note=settings ? '文件中指定的外观设置也会生效。' : '当前外观保持不变。';
      const online=boot.poetry && settings?.showPoem && !look.showPoem ? '开启诗词会联网向诗泉取诗。' : '';
      if (!confirm(`导入“${doc.title}”中的 ${doc.services?.length||0} 个入口并替换当前配置？\n${note}${online}请仅导入可信文件。`)) return;
      await saveProfile(doc);
      if (settings) importLook(settings);
      manage();
    } catch (err) { editError(err instanceof SyntaxError?Error('无法解析 JSON 文件。'):err); }
  });
  if (!portable) {
    chrome.storage.local.get(localKey).then(result=>{
      if (result[localKey]) useProfile(readProfile(result[localKey]),true);
    }).catch(editError);
    chrome.storage.onChanged.addListener((changes,area)=>{
      const next = changes[localKey]?.newValue;
      if (area==='local' && next && JSON.stringify(next)!==JSON.stringify(siteDocument(site,appearances))) {
        try { useProfile(readProfile(next)); } catch (error) { editError(error); }
      }
    });
  }
}
