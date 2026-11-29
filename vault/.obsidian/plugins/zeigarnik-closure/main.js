const {Plugin,ItemView,Modal,Notice}=require('obsidian');
const TYPE='zeigarnik-closure-view';
const SOURCES=['mandala-time-blocks','experience-note-tags'];
const QUESTIONS=[
 ['日课标签','最近，你关心哪些日课标签？'],
 ['经验回顾标签','哪些经验回顾标签值得带走？'],
 ['项目与执行','最近推进了什么项目，停手时做到哪一步？'],
 ['还放不下的事','现在还有哪些事我放不下，觉得还需要自己去处理？','也可以写以前没处理好的事。我还惦记……，因为……。'],
 ['接下来的计划','下次开始时，你愿意先做哪件事？'],
 ['兴趣线索','最近遇到哪些作品、观点或推荐，我想留到以后再了解？','我想记住……，它让我好奇的是……。'],
 ['本次取舍','这次我决定不做什么？我是怎么作出这个判断的？','我决定这次不……，因为……。'],
 ['给下次工作的寄语','下次接手时，你希望自己先看到什么？']
];
const LEGACY_QUESTIONS=QUESTIONS.slice();
LEGACY_QUESTIONS[3]=['系统运行体验','这次运行，哪里顺手，哪里让你费力？'];
LEGACY_QUESTIONS[5]=['最近的作品','最近的书、影音、游戏或文章，哪些让你有感触？'];
LEGACY_QUESTIONS[6]=['这次决定放下','哪些推荐让你心动，但这次决定先放下？'];
const questionsFor=record=>record.questionVersion===2?QUESTIONS:LEGACY_QUESTIONS;
const dayKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const blankHandoff=()=>({tags:[],plan:'',focus:''});
const blank=()=>({questionVersion:2,step:0,tags:[[],[]],text:Array(5).fill(''),handoff:blankHandoff()});
const identity=t=>JSON.stringify([t.scope||'',t.name]);
function node(parent,tag,text='',cls=''){
 const e=parent.ownerDocument.createElement(tag);if(cls)e.className=cls;e.textContent=text;parent.appendChild(e);return e;
}
function button(parent,text,handler,cls=''){
 const b=node(parent,'button',text,cls);b.type='button';b.onclick=()=>Promise.resolve().then(handler).catch(err=>new Notice(err.message));return b;
}
function empty(e){e.replaceChildren()}
function download(doc,data,name){
 const a=doc.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
 a.href=url;a.download=name+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function tagGroup(group){
 return Array.isArray(group)&&group.every(t=>t&&typeof t.name==='string'&&typeof t.note==='string'&&
  [t.label,t.scope].every(value=>value===undefined||typeof value==='string'));
}
function answers(p){
 if(!p||!Array.isArray(p.text)||p.text.length!==5||!p.text.every(x=>typeof x==='string')||
    !Array.isArray(p.tags)||p.tags.length!==2||!p.tags.every(tagGroup))return false;
 const h=p.handoff;
 return h===undefined||!!h&&tagGroup(h.tags)&&typeof h.plan==='string'&&typeof h.focus==='string';
}
function validPack(p){return answers(p)&&validReviews(p.reviews)&&typeof p.id==='string'&&p.id.length>0&&typeof p.day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(p.day)&&dayKey(new Date(p.day+'T12:00:00'))===p.day&&typeof p.time==='string'}
function display(tag){return tag.label||tag.name}
function tagLink(parent,tag,source,open){
 if(!tag.scope||tag.scope==='manual'){
  const chip=node(parent,'span',display(tag),'zc-chip');
  chip.title='此标签没有可定位的来源记录';return;
 }
 const chip=button(parent,display(tag),()=>open(tag,source),'zc-chip zc-jump');
 chip.title=(source===0?'打开日课标签汇总':'打开经验回看')+' · '+tag.name;
}
function tagNotes(parent,tags,source,open){
 for(const tag of tags){
  const entry=node(parent,'div','','zc-tag-note');
  tagLink(entry,tag,source,open);
  if(tag.note)node(entry,'p',tag.note);
 }
}
function hasHandoff(p){
 const h=p?.handoff;
 return !!h&&(!!h.focus.trim()||!!h.plan.trim()||h.tags.length>0);
}
const HANDOFF_REVIEW_KEY='module:handoff';
const ANSWER_REVIEW_KEYS=[
 'module:daily-tags','module:experience-tags','answer:execution','answer:assessment',
 'answer:plan','answer:interests','answer:choice'
];
function isClosureReviewed(pack){
 if(!pack.reviews?.length)return false;
 const completed=new Set(pack.reviews.filter(mark=>mark.done).map(mark=>mark.key));
 return ANSWER_REVIEW_KEYS.every(key=>completed.has(key)) &&
  (!hasHandoff(pack)||completed.has(HANDOFF_REVIEW_KEY));
}
function renderHandoff(parent,p,open,view){
 const plugin=view.plugin;
 const h=p.handoff;
 if(!hasHandoff(p))return;
 const box=node(parent,'section','','zc-section zc-handoff');
 const title='给下次工作的寄语';
 node(box,'h3',title);
 const legacy=[];
 if(h.focus.trim()){
  node(box,'h4','优先关注');node(box,'p',h.focus);
  legacy.push(['handoff:focus','优先关注']);
 }
 if(h.tags.length){
  node(box,'h4','接手时可用的经验');tagNotes(box,h.tags,1,open);
  for(const tag of h.tags)legacy.push(['handoff:tag:'+identity(tag),display(tag)]);
 }
 if(h.plan.trim()){
  node(box,'h4','下一步行动台的待办建议');node(box,'p',h.plan);
  legacy.push(['handoff:plan','下一步行动台的待办建议']);
 }
 reviewControls(box,view,p,HANDOFF_REVIEW_KEY,title);
 legacyReviewHistory(box,plugin,p,legacy);
}
function renderAnswers(parent,p,open,view){
 const plugin=view.plugin;
 questionsFor(p).slice(0,7).forEach(([label],i)=>{
  const section=node(parent,'section','','zc-section');
  node(section,'h4',label);
  if(i<2){
   const tags=p.tags[i];
   if(tags.length)tagNotes(section,tags,i,open);
   else node(section,'p','本次略过','zc-muted');
   reviewControls(section,view,p,ANSWER_REVIEW_KEYS[i],label);
   legacyReviewHistory(section,plugin,p,tags.map(t=>['tag:'+i+':'+identity(t),display(t)]));
  }else{
   const text=p.text[i-2];
   node(section,'p',text.trim()?text:'本次略过',text.trim()?'':'zc-muted');
   reviewControls(section,view,p,ANSWER_REVIEW_KEYS[i],label);
  }
 });
}
function legacyReviewHistory(section,plugin,pack,fields){
 let details;
 for(const [key,label] of fields){
  const mark=pack.reviews?.find(m=>m.key===key);
  const draft=currentDraft(plugin,pack,key);
  if(!mark?.notes.length&&!mark?.statusAt&&!draft)continue;
  if(!details){
   details=node(section,'details','','zc-review-history');
   node(details,'summary','旧版逐项复看');
  }
  const item=node(details,'div','','zc-legacy-entry');
  node(item,'strong',label);
  if(mark?.statusAt)node(item,'small',mark.done?' · 当时已完成':' · 当时待复看','zc-muted');
  for(const note of mark?.notes??[]){
   node(item,'small',aimStamp(note.at),'zc-legacy-time');node(item,'p',note.text);
  }
  if(draft)button(item,'继续旧批注',()=>{
   if(plugin.reviewEditor)return;
   plugin.reviewEditor=new ReviewEditor(plugin,pack,key,label,'');
   plugin.reviewEditor.open();
  });
 }
}
function validReview(mark){
 return mark && typeof mark.key==='string' && !!mark.key && typeof mark.done==='boolean' &&
  (mark.statusAt===null || isoDate(mark.statusAt)) && (!mark.done || !!mark.statusAt) &&
  Array.isArray(mark.notes) && mark.notes.every(n=>n && typeof n.id==='string' && !!n.id &&
   typeof n.text==='string' && !!n.text.trim() && isoDate(n.at)) &&
  new Set(mark.notes.map(n=>n.id)).size===mark.notes.length;
}
function isoDate(s){return typeof s==='string' && Number.isFinite(Date.parse(s))}
function validReviews(marks){
 return marks===undefined || (Array.isArray(marks) && marks.every(validReview) && new Set(marks.map(m=>m.key)).size===marks.length);
}
function combineReviews(existing=[],incoming=[]){
 const merged=new Map(existing.map(m=>[m.key,m]));
 for(const m of incoming){
  const prev=merged.get(m.key);
  if(!prev){merged.set(m.key,m);continue}
  const notes=new Map(prev.notes.map(n=>[n.id,n]));
  for(const n of m.notes){
   const match=notes.get(n.id);
   if(match && (match.text!==n.text || match.at!==n.at))throw Error('有一条同编号批注的内容不一致，请保留两个文件核对。');
   notes.set(n.id,n);
  }
  const status=m.statusAt && (!prev.statusAt || Date.parse(m.statusAt)>Date.parse(prev.statusAt))?m:prev;
  merged.set(m.key,{...prev,done:status.done,statusAt:status.statusAt,notes:[...notes.values()].sort((a,b)=>Date.parse(a.at)-Date.parse(b.at)||a.id.localeCompare(b.id))});
 }
 return [...merged.values()];
}
function reviewDraftId(record,key,kind){
 return (kind==='aim'?'aim-review:':'review:')+JSON.stringify([record.id,key]);
}
function currentDraft(plugin,pack,key,kind){
 const id=reviewDraftId(pack,key,kind);
 const draft=readAimDraft(plugin,id);
 if(!draft || typeof draft.text!=='string' || !draft.text.trim())return null;
 return pack.reviews?.find(m=>m.key===key)?.notes.some(n=>n.id===draft.id)?null:draft;
}
class ReviewEditor extends Modal{
 constructor(plugin,pack,key,label,context){
  super(plugin.app);this.plugin=plugin;this.pack=pack;this.key=key;this.label=label;this.context=context;
  this.storageId=reviewDraftId(pack,key);
  this.draft=currentDraft(plugin,pack,key)??{id:crypto.randomUUID(),text:''};
 }
 onOpen(){
  this.setTitle('补充批注');
  this.modalEl.classList.add('zc-editor-modal');this.contentEl.classList.add('zc-root','zc-editor');
  const fields=node(this.contentEl,'div','','zc-editor-fields');
  node(fields,'small',this.pack.day+' '+this.pack.time,'zc-muted');node(fields,'h3',this.label);
  if(this.context)node(fields,'p',this.context,'zc-review-context');
  const a=node(fields,'textarea');a.placeholder='后来有什么进展、补充或新的判断？';a.setAttribute('aria-label','批注内容');a.value=this.draft.text;
  const bar=node(this.contentEl,'div','','zc-tools zc-editor-actions');
  button(bar,'暂存退出',()=>this.close());
  const submit=button(bar,'保存批注',async()=>{
   if(this.saving||!this.draft.text.trim())return;
   this.saving=true;this.contentEl.inert=true;
   try{
    const n={id:this.draft.id,text:this.draft.text.trim(),at:new Date().toISOString()};
    await this.plugin.changeReview(this.pack.id,this.key,m=>{if(!m.notes.some(old=>old.id===n.id))m.notes.push(n)});
    this.committed=true;writeAimDraft(this.plugin,this.storageId,null);this.close();
   }finally{this.saving=false;this.contentEl.inert=false}
  },'mod-cta');
  submit.disabled=!a.value.trim();
  a.oninput=()=>{this.dirty=true;this.draft.text=a.value;submit.disabled=!a.value.trim();writeAimDraft(this.plugin,this.storageId,this.draft)};
  a.focus();
 }
 onClose(){
  if(this.dirty&&!this.committed){
   writeAimDraft(this.plugin,this.storageId,this.draft.text.trim()?this.draft:null);
   if(this.plugin.db.aimDraftRecovery?.[this.storageId])this.plugin.flush().catch(()=>{});
  }
  if(this.plugin.reviewEditor===this)this.plugin.reviewEditor=null;
  empty(this.contentEl);this.plugin.redraw();
 }
}
function reviewControls(host,view,pack,key,label,kind='closure'){
 const plugin=view.plugin;
 const mark=pack.reviews?.find(m=>m.key===key);
 host.classList.add('zc-review-item');
 if(mark?.done)host.classList.add('zc-reviewed');
 const title=host.firstElementChild;
 const header=node(host,'header','','zc-review-header');
 host.prepend(header);header.appendChild(title);
 const controls=node(header,'div','','zc-review-actions');
 const id=reviewDraftId(pack,key,kind);
 const target={id,pack,key,kind,label,host,trigger:null};
 const count=mark?.notes.length??0;
 const trigger=button(controls,'批注 '+count,()=>view.comments.toggle(target),'zc-comment-trigger');
 target.trigger=trigger;
 trigger.setAttribute('aria-label',label+'的批注 '+count);trigger.setAttribute('aria-expanded','false');
 if(currentDraft(plugin,pack,key,kind))trigger.title='有未提交的批注草稿';
 view.commentTargets.set(id,target);
 const done=button(controls,mark?.done?'✓ 已完成':'标记完成',async()=>{
  done.disabled=true;
  try{await plugin.changeReview(pack.id,key,m=>{
   m.done=!mark?.done;
   m.statusAt=new Date(Math.max(Date.now(),(Date.parse(m.statusAt)||0)+1)).toISOString();
  },kind)}finally{done.disabled=false}
 });
 done.setAttribute('aria-pressed',String(!!mark?.done));done.title=mark?.done?'重新设为待复看':'标记整个模块已复看完成';
}
const collator = new Intl.Collator('zh-CN', {numeric:true});
function addressOf(tag) {
 const label = display(tag), match = /^([#]?)([a-z0-9]+(?:[./@+][a-z0-9]+)*)\s*-\s*(.*)$/i.exec(label);
 return match ? {prefix:match[1]+match[2],parts:match[2].split(/[./]/),caption:match[3]} : {prefix:'',parts:[],caption:label};
}
function compareTags(a,b) {
 const x=a.address.parts,y=b.address.parts;
 if (!!x.length!==!!y.length) return x.length ? -1 : 1;
 for(let i=0;i<Math.min(x.length,y.length);i++){const order=collator.compare(x[i],y[i]);if(order)return order}
 return x.length-y.length || collator.compare(a.address.caption,b.address.caption) || collator.compare(a.tag.name,b.tag.name);
}
class TagPicker extends Modal {
 constructor(editor,source,group) {
  super(editor.app);
  this.editor=editor;
  this.i=source ?? (editor.d.step===0?0:1);
  this.group=group ?? (editor.d.step===7?editor.d.handoff.tags:editor.d.tags[this.i]);
  this.selected=new Map(this.group.map(t=>[identity(t),{...t}]));
  this.options=new Map(this.selected);
  this.ticket=0;
 }
 onOpen() {
  const e=this.contentEl, kind=this.i===0?'daily':'experience';
  this.modalEl?.classList.add('zc-picker-modal','zc-modal-'+kind);
  e.classList.add('zc-root','zc-picker','zc-picker-'+kind);
  this.setTitle('选择'+QUESTIONS[this.i][0]);
  this.search=node(e,'input');
  this.search.type='search';
  this.search.placeholder='搜索原名或义名';
  this.search.setAttribute('aria-label',this.search.placeholder);
  this.search.oninput=()=>this.draw();
  this.summary=node(e,'div','','zc-picker-summary');
  this.status=node(e,'div','','zc-muted');
  this.status.setAttribute('role','status');
  this.viewport=node(e,'div','','zc-picker-scroll');
  this.list=node(this.viewport,'div','','zc-picker-list');
  this.tray=node(e,'div','','zc-picker-tray');
  const foot=node(e,'footer','','zc-picker-footer');
  button(foot,'刷新标签',()=>this.load());
  button(foot,'手动加入搜索词',()=>{
   const name=this.search.value.trim();if(!name)return;
   const t={scope:'manual',name,label:name,note:''};
   this.options.set(identity(t),t);
   this.selected.set(identity(t),this.selected.get(identity(t))||t);
   this.draw();
  });
  button(foot,'取消',()=>this.close(),'zc-cancel');
  button(foot,'确认选择',()=>this.confirm(),'mod-cta');
  this.draw();this.search.focus();this.load();
 }
 confirm() {
  if(this.sourceOwner && (this.app.plugins.getPlugin(SOURCES[this.i])!==this.sourceOwner ||
     this.i===0 && this.sourceOwner.getTimeCaptureSourceNotePath()!==this.sourceScope))
   throw Error('标签来源已切换，请取消并重新选择。');
  this.group.splice(0,this.group.length,...this.selected.values());
  this.editor.changed();this.close();this.editor.draw();
 }
 async load() {
  this.controller?.abort();
  const controller=this.controller=new AbortController(), ticket=++this.ticket;
  this.status.textContent='正在读取标签…';
  const get=()=>this.app.plugins.getPlugin(SOURCES[this.i]),owner=get();
  const accept=result=>{
   if(ticket!==this.ticket || controller.signal.aborted)return;
   if(get()!==owner || result.version!==1 || !Array.isArray(result.tags)) {
    this.status.textContent='来源已变化，请刷新。';return;
   }
   this.sourceOwner=owner;this.sourceScope=result.scope;
   this.options=new Map(this.selected);
   for(const {raw,label,color,count} of result.tags) {
    const tag={scope:result.scope,name:raw,label:label||raw,note:''},key=identity(tag);
    this.options.set(key,{...tag,color,count});
    if(this.selected.has(key))this.selected.set(key,{...tag,note:this.selected.get(key).note});
   }
   this.status.textContent=result.partial?'正在更新经验片段索引…':'';
   this.draw();
  };
  try {
   if(typeof owner?.getClosureTagsV1!=='function')throw Error('标签来源未启用或尚未更新，可手动添加。');
   accept(await owner.getClosureTagsV1({signal:controller.signal,onUpdate:accept}));
  }catch(err){if(ticket===this.ticket)this.status.textContent=err.message}
 }
 draw() {
  const query=this.search.value.trim().replace(/^#/,'').toLocaleLowerCase();
  const matches=[...this.options.entries()].filter(([,t])=>[t.name,display(t)].some(s=>s.toLocaleLowerCase().includes(query)))
   .map(([key,tag])=>({key,tag,address:addressOf(tag)})).sort(compareTags);
  const focusKey=this.contentEl.ownerDocument.activeElement?.dataset.zcKey;
  const top=this.viewport.scrollTop;
  empty(this.list);
  this.list.style.setProperty('--zc-rows-3',Math.max(1,Math.ceil(matches.length/3)));
  this.list.style.setProperty('--zc-rows-2',Math.max(1,Math.ceil(matches.length/2)));
  this.summary.textContent='匹配 '+matches.length+' / '+this.options.size+' 个标签';
  if(!matches.length)node(this.list,'p',query?'没有匹配的标签':'暂无可选标签','zc-muted');
  for(const {key,tag,address} of matches) {
   const row=node(this.list,'label','','zc-picker-row'),box=node(row,'input');
   row.title=tag.name;box.type='checkbox';box.dataset.zcKey=key;box.checked=this.selected.has(key);
   const label=node(row,'span','','zc-tag-title');
   if(address.prefix){node(label,'b',address.prefix);node(label,'span',' - '+address.caption)}else label.textContent=address.caption;
   if(tag.color)row.style.setProperty('--zc-tag-color',tag.color);
   if(this.i===1 && Number.isInteger(tag.count))node(row,'small',String(tag.count),'zc-tag-uses').title='使用此标签的片段数';
   if(key===focusKey)box.focus({preventScroll:true});
   box.onchange=()=>{
    if(box.checked){
     const note=this.group.find(t=>identity(t)===key)?.note||'';
     this.selected.set(key,{name:tag.name,scope:tag.scope,label:display(tag),note});
    }else this.selected.delete(key);
    this.drawTray();
   };
  }
  this.viewport.scrollTop=top;
  this.drawTray();
 }
 drawTray() {
  empty(this.tray);node(this.tray,'small','已选 '+this.selected.size);
  for(const [key,t] of this.selected){
   const chip=button(this.tray,display(t)+' ×',()=>{this.selected.delete(key);this.draw()});
   chip.setAttribute('aria-label','移除 '+display(t));
  }
 }
 onClose(){this.ticket++;this.controller?.abort();this.editor.picker=null;empty(this.contentEl)}
}
class Editor extends Modal{
 constructor(plugin){super(plugin.app);this.plugin=plugin;this.d=plugin.db.draft}
 onOpen(){
  this.modalEl.classList.add('zc-editor-modal');
  this.contentEl.classList.add('zc-root','zc-editor');
  this.draw();
 }
 changed(){this.plugin.schedule()}
 draw(){
  const d=this.d,i=d.step;empty(this.contentEl);this.setTitle('运行收尾');
  const e=node(this.contentEl,'div','','zc-editor-fields');
  const [label,prompt,hint]=questionsFor(d)[i];
  node(e,'small',(i+1)+' / '+QUESTIONS.length+'　·　'+label,'zc-muted');node(e,'h3',prompt);
  if(i<2||i===7){
   const handoff=i===7;
   if(handoff)d.handoff??=blankHandoff();
   const source=i===0?0:1;
   button(e,'选择'+QUESTIONS[source][0],()=>{this.picker=new TagPicker(this);this.picker.open()});
   for(const t of (handoff?d.handoff.tags:d.tags[source])){
    const group=node(e,'div','','zc-annotation');
    tagLink(group,t,source,async(tag,kind)=>{
     if(this.busy)return;
     this.busy=true;this.contentEl.inert=true;
     try{await this.plugin.flush();await this.plugin.openTag(tag,kind);this.close()}
     finally{this.busy=false;this.contentEl.inert=false}
    });
    const a=node(group,'textarea');a.value=t.note;a.setAttribute('aria-label',display(t)+' 的批语');
    a.placeholder=handoff?'给下次的评价与说明，例如这条经验适合用在哪里':'此刻的想法……';
    a.oninput=()=>{t.note=a.value;this.changed()};
   }
   if(handoff){
    for(const [key,title,hint] of [['plan','下一步行动台的待办建议','哪些待办值得重新整理？下次先推进哪一项？'],['focus','优先关注','给下次接手的自己留一句重点。']]){
     const group=node(e,'label','','zc-annotation');node(group,'b',title);
     const a=node(group,'textarea');a.value=d.handoff[key];a.placeholder=hint;a.oninput=()=>{d.handoff[key]=a.value;this.changed()};
    }
   }
  }else{
   const a=node(e,'textarea');
   a.value=d.text[i-2];
   a.setAttribute('aria-label',label);
   a.placeholder=hint??'写下想法，或略过这一问。';
   a.oninput=()=>{d.text[i-2]=a.value;this.changed()}
  }
  const bar=node(this.contentEl,'div','','zc-tools zc-editor-actions');button(bar,'暂存退出',async()=>{await this.plugin.flush();this.close()});
  if(i)button(bar,'上一步',()=>{d.step--;this.changed();this.draw()});
  button(bar,i===QUESTIONS.length-1?'提交并封存':'提交此问，继续',async()=>{if(i<QUESTIONS.length-1){d.step++;this.changed();this.draw();return}
   if(this.busy)return;this.busy=true;this.contentEl.inert=true;
   try{const p=await this.plugin.seal(d);this.plugin.select(p);this.close();new Notice('本次收尾已封存。')}finally{this.busy=false;this.contentEl.inert=false}
  },'mod-cta');
 }
 onClose(){this.picker?.close();if(this.plugin.editor===this)this.plugin.editor=null;this.plugin.flush().catch(()=>{});this.plugin.redraw();empty(this.contentEl)}
}
const AIM_STEPS=[
 ['当前情况','现在做到哪里了？这次最想推进什么？'],
 ['手边资料','这次动手，要把哪些经验放在手边？'],
 ['卡点','哪一步最可能卡住？你准备先验证什么？'],
 ['此前经验','这次能沿用哪种做法？要怎样用到眼前这件事上？'],
 ['具体待办','先做什么，再做什么？']
];
function newAim(){
 return {id:crypto.randomUUID(),step:0,title:'',situation:'',goal:'',tags:[],files:[],resources:'',blocker:'',method:'',actions:''};
}
function validTask(t){
 return !!t && ['id','title','situation','goal','resources','blocker','method','started','summary'].every(k=>typeof t[k]==='string') &&
  !!t.id && !!t.title.trim() && Number.isFinite(Date.parse(t.started)) &&
  (t.finished===null || typeof t.finished==='string' && Number.isFinite(Date.parse(t.finished))) &&
  validReviews(t.reviews) && tagGroup(t.tags) && Array.isArray(t.files) && t.files.every(f=>typeof f==='string') &&
  Array.isArray(t.todos) && t.todos.every(a=>a && typeof a.text==='string' && typeof a.done==='boolean');
}
function validTasks(items){return Array.isArray(items)&&items.every(validTask)&&new Set(items.map(t=>t.id)).size===items.length}
function aimStamp(date){const d=new Date(date);return dayKey(d)+' '+d.toTimeString().slice(0,5)}
function aimKey(id){return 'zeigarnik-closure:aim:'+id}
function readAimDraft(plugin,id){
 let saved=plugin.db.aimDraftRecovery?.[id];
 if(!saved){try{saved=plugin.app.loadLocalStorage(aimKey(id))}catch{/* Recovery may be the only available store. */}}
 if(id==='plan' && saved && plugin.db.aimTasks?.some(t=>t.id===saved.id))return null;
 return saved;
}
function writeAimDraft(plugin,id,value){
 const copy=value===null?null:JSON.parse(JSON.stringify(value));
 let localSaved=true;
 try{
  plugin.app.saveLocalStorage(aimKey(id),copy);
  localSaved=JSON.stringify(plugin.app.loadLocalStorage(aimKey(id))??null)===JSON.stringify(copy);
 }catch{localSaved=false}
 const recovery=plugin.db.aimDraftRecovery;
 if(!localSaved && copy){
  if(!recovery?.[id])new Notice('本机暂存不可用，草稿将保存到插件数据。');
  (plugin.db.aimDraftRecovery??={})[id]=copy;
  plugin.schedule();
 }else if(recovery && Object.hasOwn(recovery,id)){
  delete recovery[id];plugin.schedule();
 }
}
function aimField(parent,label,value,placeholder,change,short=false){
 const wrap=node(parent,'label','','zc-annotation');
 node(wrap,'b',label);
 const input=node(wrap,short?'input':'textarea');
 if(short)input.type='text';
 input.value=value;input.placeholder=placeholder;
 input.oninput=()=>change(input.value);
 return input;
}
function aimParagraph(parent,title,text){
 if(!text.trim())return;
 const box=node(parent,'section','','zc-section');node(box,'h4',title);node(box,'p',text);
}
function aimModule(view,paper,task,key,label){
 const section=node(paper,'section','','zc-section');
 node(section,'h4',label);
 reviewControls(section,view,task,key,label,'aim');
 return section;
}
function aimText(parent,text,emptyLabel='尚未填写'){
 node(parent,'p',text.trim()?text:emptyLabel,text.trim()?'':'zc-muted');
}
class AimEditor extends Modal{
 constructor(view,task){
  super(view.plugin.app);this.view=view;this.plugin=view.plugin;this.task=task;
  this.key=task?'summary:'+task.id:'plan';
  const saved=readAimDraft(this.plugin,this.key);
  this.d=task?{summary:saved?.summary??task.summary}:saved?JSON.parse(JSON.stringify(saved)):newAim();
 }
 changed(){
  this.dirty=true;
  try{writeAimDraft(this.plugin,this.key,this.d);this.draftFailed=false}
  catch(err){if(!this.draftFailed)new Notice('本机草稿暂存失败，请保留窗口并重试。');this.draftFailed=true}
 }
 onOpen(){
  this.modalEl.classList.add('zc-editor-modal','zc-aim-editor');
  this.contentEl.classList.add('zc-root','zc-editor');
  this.draw();
 }
 draw(){
  const d=this.d,task=this.task;
  empty(this.contentEl);this.setTitle(task?'执行总结':'调整大炮口');
  const e=node(this.contentEl,'div','','zc-editor-fields');
  const field=(key,title,hint,short)=>aimField(e,title,d[key],hint,v=>{d[key]=v;this.changed()},short);
  if(task){
   node(e,'h3',task.title);aimParagraph(e,'当时的目标',task.goal);
   if(task.todos.length){
    const box=node(e,'details','','zc-task-original');
    node(box,'summary','原定待办 · 已完成 '+task.todos.filter(x=>x.done).length+' / '+task.todos.length);
    for(const a of task.todos)node(box,'p',(a.done?'✓ ':'○ ')+a.text);
   }
   field('summary','实际完成了什么？和原先的判断相比，哪里值得保留或调整？','写下结果、偏差，以及下次想复用的做法。');
  }else{
   const [label,prompt]=AIM_STEPS[d.step];
   node(e,'small','开工布置　'+(d.step+1)+' / '+AIM_STEPS.length+'　·　'+label,'zc-muted');
   node(e,'h3',prompt);
   if(d.step===0){
    field('title','任务名称','给这次工作起个方便找回的名字',true);
    field('situation','当前情况','已经知道什么？停在哪一步？');
    field('goal','目标与重点','做到什么，就算这次有了进展？');
   }else if(d.step===1){
    button(e,'选择经验回顾标签',()=>{this.picker=new TagPicker(this,1,d.tags);this.picker.open()});
    for(const t of d.tags){
     aimField(e,display(t),t.note,'写下这条经验里你准备参考什么。',v=>{t.note=v;this.changed()});
    }
    if(d.files.length||d.resources.trim()){
     const previous=node(e,'details','','zc-task-original');
     node(previous,'summary','查看之前保存的资料');
     for(const path of d.files)node(previous,'p',path);
     aimParagraph(previous,'资源备注',d.resources);
    }
   }else if(d.step===2)field('blocker','卡点与突破口','我现在拿不准的是……，可以先试……');
   else if(d.step===3)field('method','应用范式与此前经验','上次有效的步骤是什么？这次需要怎样调整？');
   else field('actions','具体待办','每行写一个动作，第一行就是开工后的第一步。');
  }
  const bar=node(this.contentEl,'div','','zc-tools zc-editor-actions');
  button(bar,'暂存退出',()=>{if(this.dirty)this.changed();if(!this.draftFailed)this.close()});
  if(!task&&d.step>0)button(bar,'上一步',()=>{d.step--;this.changed();this.draw()});
  button(bar,task?'保存总结':d.step===4?'开始执行':'下一问',async()=>{
   if(this.busy)return;
   if(!task&&!d.title.trim()){new Notice('先给这次任务起个名字，方便稍后找回。');return}
   if(!task&&d.step<4){d.step++;this.changed();this.draw();return}
   if(task&&!d.summary.trim()){new Notice('写下一句执行结果，就可以保存总结。');return}
   this.busy=true;this.contentEl.inert=true;
   try{
    const now=new Date().toISOString();
    await this.plugin.changeTasks(items=>{
     if(task){
      const target=items.find(t=>t.id===task.id);
      if(!target||target.finished)throw Error('任务状态已变化，请重新查看。');
      target.summary=d.summary;target.finished=now;
     }else if(!items.some(t=>t.id===d.id)){
      const {step,actions,...answers}=d;
      const todos=actions.split(/\r?\n/).map(v=>v.trim()).filter(Boolean).map(text=>({text,done:false}));
      items.unshift({...answers,title:d.title.trim(),started:now,finished:null,summary:'',todos});
     }
    });
    this.committed=true;writeAimDraft(this.plugin,this.key,null);
    this.view.taskId=task?.id??d.id;this.close();this.plugin.redraw();
   }finally{this.busy=false;this.contentEl.inert=false}
  },'mod-cta');
 }
 onClose(){
  this.picker?.close();
  if(this.dirty&&!this.committed){this.changed();if(this.plugin.db.aimDraftRecovery?.[this.key])this.plugin.flush().catch(()=>{})}
  if(this.plugin.aimEditor===this)this.plugin.aimEditor=null;
  this.plugin.redraw();empty(this.contentEl);
 }
}
function openAim(view,task){
 if(view.plugin.aimEditor)return;
 const editor=new AimEditor(view,task);view.plugin.aimEditor=editor;editor.open();
}
function renderAimView(view,e){
 const plugin=view.plugin,tasks=plugin.db.aimTasks??[];
 const header=node(e,'header','','zc-cover zc-aim-cover'),copy=node(header,'div');
 node(copy,'h2','调整大炮口');node(copy,'p','动手前定好方向，做完后回来核对。');
 button(header,readAimDraft(plugin,'plan')?'继续任务布置':'新建任务布置',()=>openAim(view),'mod-cta');
 const layout=node(e,'div','','zc-layout'),side=node(layout,'aside'),paper=node(layout,'article','','zc-paper');
 const active=tasks.filter(t=>!t.finished),done=tasks.filter(t=>t.finished);
 const current=tasks.find(t=>t.id===view.taskId)??active[0]??done[0];
 for(const [label,group] of [['执行中',active],['已总结',done]]){
  node(side,'h4',label+' · '+group.length);
  for(const t of group){
   const b=button(side,t.title,()=>{view.taskId=t.id;view.draw()},'zc-task-item');
   b.setAttribute('aria-pressed',String(t===current));node(b,'small',aimStamp(t.started));
  }
 }
 const tools=node(side,'div','','zc-tools');button(tools,'导出任务布置',()=>download(e.ownerDocument,{format:'zc-aim-v1',tasks},'任务布置'));
 const input=node(tools,'input');input.type='file';input.accept='.json';input.hidden=true;
 button(tools,'调取任务文件',()=>input.click());
 input.onchange=async()=>{try{
  const f=input.files[0];if(!f)return;const obj=JSON.parse(await f.text());
  if(obj.format!=='zc-aim-v1'||!validTasks(obj.tasks))throw Error('请选择有效的任务布置文件。');
  await plugin.changeTasks(items=>{
   const byId=new Map(items.map(task=>[task.id,task]));
   for(const task of obj.tasks){
    const current=byId.get(task.id);
    if(!current)items.push(task);
    else if(task.reviews?.length)current.reviews=combineReviews(current.reviews,task.reviews);
   }
   items.sort((a,b)=>Date.parse(b.started)-Date.parse(a.started));
  });new Notice('任务布置已调取。');
 }catch(err){new Notice(err.message)}finally{input.value=''}};
 if(!current){
  node(paper,'h2','准备开始哪一件事？');
  node(paper,'p','从「新建任务布置」开始，依次梳理现状与目标、手边资料、卡点、经验用法和待办。');
  return;
 }
 const t=current;
 node(paper,'small',(t.finished?'已总结':'执行中')+'　·　'+aimStamp(t.started),'zc-muted');
 node(paper,'h2',t.title);
 const context=aimModule(view,paper,t,'aim:context','当前情况与目标');
 node(context,'strong','当前情况');aimText(context,t.situation);
 node(context,'strong','目标与重点');aimText(context,t.goal);
 const section=aimModule(view,paper,t,'aim:todos','具体待办');
 if(t.todos.length){
  for(const [index,a] of t.todos.entries()){
   const row=node(section,'label','','zc-check'),box=node(row,'input');box.type='checkbox';box.checked=a.done;
   box.disabled=!!t.finished;node(row,'span',a.text);
   box.onchange=async()=>{const checked=box.checked;box.disabled=true;
    try{await plugin.changeTasks(items=>{
     const target=items.find(x=>x.id===t.id);
     if(!target||target.finished)throw Error('任务状态已变化');
     target.todos[index].done=checked;
    })}catch(err){new Notice(err.message);view.draw()}
   };
  }
 }else node(section,'p','暂无待办。','zc-muted');
 const materials=aimModule(view,paper,t,'aim:materials','手边资料');
 if(t.tags.length)tagNotes(materials,t.tags,1,(tag,i)=>plugin.openTag(tag,i));
 if(t.files.length){
  node(materials,'strong','资源文件');
  for(const path of t.files)button(materials,path,async()=>{
   const file=plugin.app.vault.getAbstractFileByPath(path);
   if(!file||typeof file.extension!=='string')throw Error('库内找不到这个文件：'+path);
   await plugin.app.workspace.getLeaf('tab').openFile(file);
  },'zc-resource');
 }
 if(t.resources.trim()){node(materials,'strong','其他可用资源');aimText(materials,t.resources)}
 if(!t.tags.length&&!t.files.length&&!t.resources.trim())node(materials,'p','尚未添加资料。','zc-muted');
 aimText(aimModule(view,paper,t,'aim:blocker','卡点与突破口'),t.blocker);
 aimText(aimModule(view,paper,t,'aim:method','应用范式与此前经验'),t.method);
 const summary=aimModule(view,paper,t,'aim:summary','执行总结');
 if(t.finished){
  node(summary,'small',aimStamp(t.finished),'zc-muted');aimText(summary,t.summary);
 }else button(summary,readAimDraft(plugin,'summary:'+t.id)?'继续执行总结':'写执行总结',()=>openAim(view,t),'mod-cta');
}
class ModuleCommentPanel {
 constructor(view,element){
  this.view=view;this.plugin=view.plugin;this.el=element;this.target=null;
  element.setAttribute('aria-label','模块批注');element.hidden=true;
 }
 close(restoreFocus=false){
  const target=this.target;this.target=null;
  this.el.hidden=true;this.view.frame.classList.remove('zc-panel-open');empty(this.el);
  if(target){
   this.highlight(target,false);
   if(restoreFocus)target.trigger.focus({preventScroll:true});
  }
 }
 highlight(target,on){
  target.host.classList.toggle('zc-comment-selected',on);
  target.trigger.setAttribute('aria-expanded',String(on));
 }
 toggle(target){
  const same=this.target?.id===target.id;
  this.close(same);
  if(same)return;
  // Transfer the single writer of a module draft between workspace leaves.
  for(const other of this.plugin.views){
   if(other!==this.view && other.comments?.target?.id===target.id)other.comments.close();
  }
  this.target=target;this.highlight(target,true);
  this.el.hidden=false;this.view.frame.classList.add('zc-panel-open');
  const head=node(this.el,'header','','zc-panel-head');
  const caption=node(head,'div');node(caption,'small','模块批注','zc-muted');node(caption,'h3',target.label);
  const x=button(head,'×',()=>this.close(true));x.setAttribute('aria-label','收起批注');x.title='收起批注';
  this.log=node(this.el,'div','','zc-panel-log');this.log.setAttribute('aria-live','polite');
  const body=node(this.el,'div','','zc-panel-compose');
  const wrap=node(body,'label');node(wrap,'strong','追加批注');
  this.input=node(wrap,'textarea');this.input.placeholder='这次复看，有什么补充？';this.input.setAttribute('aria-label','批注内容');
  this.submit=button(body,'保存批注',()=>this.save(),'mod-cta');
  this.draft=currentDraft(this.plugin,target.pack,target.key,target.kind)??{id:crypto.randomUUID(),text:''};
  this.input.value=this.draft.text;
  this.input.oninput=()=>{
   this.draft.text=this.input.value;
   writeAimDraft(this.plugin,target.id,this.draft.text?this.draft:null);
   this.updateComposer();
  };
  this.el.onkeydown=evt=>{if(evt.key==='Escape'&&!evt.isComposing){evt.preventDefault();this.close(true)}};
  this.notes=null;this.refresh(target);
  const reader=this.view.reader, bounds=reader.getBoundingClientRect(), anchor=target.trigger.getBoundingClientRect();
  if(anchor.bottom>bounds.bottom || anchor.top<bounds.top){
   reader.scrollTop+=anchor.top-bounds.top-12;
  }
  x.focus({preventScroll:true});
 }
 updateComposer(){
  const busy=this.plugin.pendingComments.has(this.target.id);
  this.input.disabled=busy;this.submit.disabled=busy||!this.input.value.trim();
 }
 refresh(target){
  if(!this.target)return;
  if(!target){this.close();return}
  this.target=target;this.highlight(target,true);
  const mark=target.pack.reviews?.find(m=>m.key===target.key),notes=mark?.notes;
  if(this.notes!==notes){
   this.notes=notes;empty(this.log);
   if(!notes?.length)node(this.log,'p','尚无批注。','zc-muted');
   for(const n of notes??[]){
    const entry=node(this.log,'div','','zc-review-entry');
    node(entry,'small',aimStamp(n.at),'zc-muted');node(entry,'p',n.text);
   }
   this.log.scrollTop=this.log.scrollHeight;
  }
  if(notes?.some(n=>n.id===this.draft.id)){
   this.draft={id:crypto.randomUUID(),text:''};this.input.value='';
  }
  this.updateComposer();
 }
 async save(){
  const target=this.target,text=this.draft.text.trim(),plugin=this.plugin;
  if(!text || plugin.pendingComments.has(target.id))return;
  const note={id:this.draft.id,text,at:new Date().toISOString()};
  plugin.pendingComments.add(target.id);this.updateComposer();
  try{
   await plugin.changeReview(target.pack.id,target.key,mark=>{
    if(!mark.notes.some(n=>n.id===note.id))mark.notes.push(note);
   },target.kind);
   if(readAimDraft(plugin,target.id)?.id===note.id)writeAimDraft(plugin,target.id,null);
  }finally{
   plugin.pendingComments.delete(target.id);
   for(const v of plugin.views){
    if(v.comments?.target?.id===target.id)v.comments.refresh(v.commentTargets.get(target.id));
   }
  }
 }
}
class ClosureView extends ItemView{
 constructor(leaf,plugin){super(leaf);this.plugin=plugin;this.day=dayKey(new Date());this.month=this.day.slice(0,7);this.selected='';this.mode='closure';this.taskId='';this.handoffId=''}
 getViewType(){return TYPE}getDisplayText(){return '蔡加尼克效应结束者'}getIcon(){return 'book-check'}
 async onOpen(){
  this.plugin.views.add(this);this.contentEl.classList.add('zc-root','zc-workspace');
  this.frame=node(this.contentEl,'div','','zc-frame');this.reader=node(this.frame,'div','','zc-reader');
  this.comments=new ModuleCommentPanel(this,node(this.frame,'aside','','zc-comment-panel'));
  this.commentTargets=new Map();this.draw();
 }
 async onClose(){this.comments.close();this.plugin.views.delete(this)}
 pick(day,id=''){this.day=day;this.month=day.slice(0,7);this.selected=id;this.handoffId='';this.comments.close();this.draw()}
 draw(){
  const e=this.reader;empty(e);this.commentTargets.clear();
  const modes=node(e,'nav','','zc-modes');modes.setAttribute('aria-label','工作阶段');
  for(const [id,label] of [['aim','调整大炮口'],['closure','运行收尾']]){
   const b=button(modes,label,()=>{this.mode=id;this.draw()});
   b.setAttribute('aria-pressed',String(this.mode===id));
  }
  if(this.mode==='aim'){
   renderAimView(this,e);
   if(this.comments.target)this.comments.refresh(this.commentTargets.get(this.comments.target.id));
   return;
  }
  const head=node(e,'header','','zc-cover');const copy=node(head,'div');node(copy,'h2',this.getDisplayText());node(copy,'p','把这次运行收好，给下次开始留一条线索。');
  button(head,this.plugin.db.draft?'继续上次收尾':'开始一次收尾',()=>this.plugin.begin(),'mod-cta');
  const layout=node(e,'div','','zc-layout');const nav=node(layout,'aside'),r=node(layout,'article','','zc-paper');const controls=node(nav,'div','','zc-tools');
  const [y,m]=this.month.split('-').map(Number);node(controls,'strong',y+' 年 '+m+' 月');
  const move=n=>{this.month=dayKey(new Date(y,m-1+n,1)).slice(0,7);this.draw()};
  button(controls,'‹',()=>move(-1)).setAttribute('aria-label','上个月');button(controls,'今天',()=>this.pick(dayKey(new Date())));button(controls,'›',()=>move(1)).setAttribute('aria-label','下个月');
  const grid=node(nav,'div','','zc-grid');for(const s of '一二三四五六日')node(grid,'small',s);for(let n=0;n<(new Date(y,m-1,1).getDay()+6)%7;n++)node(grid,'span');
  const packs=this.plugin.db.packs,days=new Set(packs.map(p=>p.day));
  for(let i=1;i<=new Date(y,m,0).getDate();i++){const key=dayKey(new Date(y,m-1,i));const b=button(grid,String(i),()=>this.pick(key),days.has(key)?'zc-mark':'');b.setAttribute('aria-pressed',String(key===this.day));b.title=key+(days.has(key)?' · 有收尾包':'')}
  const list=packs.filter(p=>p.day===this.day).sort((a,b)=>collator.compare(b.time,a.time));
  const current=list.find(p=>p.id===this.selected)||list[0];
  node(nav,'h4','当日收尾 · '+list.length+' 条');
  if(!list.length)node(nav,'p','这一天还没有收尾记录。','zc-muted');
  const totals=new Map(),positions=new Map();
  for(const p of list)totals.set(p.time,(totals.get(p.time)??0)+1);
  for(const p of list){
   const position=(positions.get(p.time)??0)+1;
   positions.set(p.time,position);
   const label=totals.get(p.time)>1?p.time+' · 第 '+position+' 条':p.time;
   const entry=button(nav,label,()=>this.pick(p.day,p.id),'zc-recent');
   if(isClosureReviewed(p))node(entry,'span','✓ 已完成','zc-day-complete');
   entry.setAttribute('aria-pressed',String(p===current));
  }
  node(r,'small',this.day,'zc-muted');node(r,'h2',current?'运行收尾记录':'这一天还没有收尾记录');
  const history=packs.filter(hasHandoff);
  if(history.length){
   const box=node(r,'section','','zc-letters');
   const anchor=this.handoffId || (hasHandoff(current)?current.id:'');
   if(!anchor){
    button(box,'打开工作寄语',()=>{this.handoffId=history[0].id;this.draw()});
    node(box,'small','最近一条 · '+history[0].day+' '+history[0].time,'zc-muted');
   }else{
    const at=Math.max(0,history.findIndex(p=>p.id===anchor)), letter=history[at];
    const bar=node(box,'div','','zc-tools');
    node(bar,'strong',letter.day+' '+letter.time+' · 工作寄语');
    node(bar,'small',(at+1)+' / '+history.length,'zc-muted');
    const turn=offset=>{this.handoffId=history[at+offset].id;this.draw()};
    button(bar,'早一条',()=>turn(1)).disabled=at===history.length-1;
    button(bar,'晚一条',()=>turn(-1)).disabled=at===0;
    renderHandoff(box,letter,(tag,source)=>this.plugin.openTag(tag,source),this);
    if(letter.id!==current?.id)button(box,'查看这次完整收尾',()=>this.pick(letter.day,letter.id));
   }
  }
  if(current){const tabs=node(r,'div','','zc-tools');for(const p of list)button(tabs,p.time,()=>this.pick(p.day,p.id)).setAttribute('aria-pressed',String(p===current));renderAnswers(r,current,(tag,source)=>this.plugin.openTag(tag,source),this);button(r,'导出这一份',()=>download(e.ownerDocument,current,'收尾包-'+current.day))}
  if(this.comments.target)this.comments.refresh(this.commentTargets.get(this.comments.target.id));
  const foot=node(nav,'div','','zc-tools');button(foot,'导出全部收尾',()=>download(e.ownerDocument,{version:1,packs:this.plugin.db.packs},'全部收尾包'));
  const file=node(foot,'input');file.type='file';file.accept='.json';file.hidden=true;button(foot,'调取文件',()=>file.click());file.onchange=async()=>{try{const f=file.files[0];if(!f)return;const j=JSON.parse(await f.text());await this.plugin.importPacks(j)}catch(err){new Notice(err.message)}finally{file.value=''}};
 }
}
module.exports=class ClosurePlugin extends Plugin{
 async onload(){
  this.views=new Set();this.pendingComments=new Set();this.tail=Promise.resolve();this.revision=0;this.saved=0;
  const db=await this.loadData();
  if(db!=null&&!(db.version===1&&Array.isArray(db.packs)&&db.packs.every(validPack)&&(db.draft===null||answers(db.draft)&&Number.isInteger(db.draft.step)&&db.draft.step>=0&&db.draft.step<QUESTIONS.length)))throw Error('收尾数据格式无法识别，请保留原文件。');
  this.db=db||{version:1,draft:null,packs:[]};
  if(db?.aimTasks!==undefined && !validTasks(db.aimTasks))throw Error('任务布置记录格式无法识别，请保留原文件。');
  this.registerView(TYPE,l=>new ClosureView(l,this));this.addCommand({id:'open',name:'打开收尾月历',callback:()=>this.openView()});
  this.addCommand({id:'begin',name:'开始或继续运行收尾',callback:()=>this.begin()});
 }
 async changeTasks(mutate){
  const run=async()=>{
   const next=JSON.parse(JSON.stringify(this.db.aimTasks??[]));mutate(next);
   if(!validTasks(next))throw Error('任务布置格式无效。');
   const rev=this.revision;
   const snapshot=JSON.parse(JSON.stringify({...this.db,aimTasks:next}));
   try{await this.saveData(snapshot)}catch(err){throw Error('任务布置保存失败，原记录仍保留，可重试。')}
   this.db.aimTasks=next;this.saved=rev;
  };
  this.tail=this.tail.catch(()=>{}).then(run);
  await this.tail;this.redraw();
 }
 async openTag(tag,source){
  const owner=this.app.plugins.getPlugin(SOURCES[source]);
  if(typeof owner?.openClosureTagV1!=='function')throw Error('请启用并加载新版'+(source===0?'日课':'经验回看')+'插件，然后再打开这个标签。');
  await owner.openClosureTagV1({scope:tag.scope,raw:tag.name});
 }
 async openView(){const w=this.app.workspace;let l=w.getLeavesOfType(TYPE)[0];if(!l){l=w.getLeaf('tab');await l.setViewState({type:TYPE,active:true})}await w.revealLeaf(l)}
 begin(){if(this.editor||this.sealing)return;if(!this.db.draft){this.db.draft=blank();this.schedule()}this.editor=new Editor(this);this.editor.open()}
 redraw(){for(const v of this.views)v.draw()}
 select(p){for(const v of this.views){v.mode='closure';v.pick(p.day,p.id)}}
 schedule(){this.revision++;clearTimeout(this.timer);this.timer=setTimeout(()=>this.flush().catch(()=>{}),220)}
 flush(){clearTimeout(this.timer);const save=async()=>{if(this.saved===this.revision)return;const rev=this.revision,snapshot=JSON.parse(JSON.stringify(this.db));try{await this.saveData(snapshot);this.saved=rev}catch(err){new Notice('收尾保存失败，当前内容保留在内存中，请重试。');throw err}};
  this.tail=this.tail.catch(()=>{}).then(save);return this.tail;
 }
 async seal(d){
  if(this.sealing||this.db.draft!==d)throw Error('草稿状态已变化');this.sealing=true;
  try{await this.flush();const now=new Date(),p={tags:d.tags,text:d.text,handoff:d.handoff||blankHandoff(),id:crypto.randomUUID(),day:dayKey(now),time:now.toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false})};
   if(d.questionVersion!==undefined)p.questionVersion=d.questionVersion;
   this.db.packs.unshift(p);this.db.draft=null;this.revision++;
   try{await this.flush()}catch(err){this.db.packs=this.db.packs.filter(v=>v!==p);this.db.draft=d;this.schedule();throw err}return p;
  }finally{this.sealing=false}
 }
 // Apply each patch to the latest state in the shared save queue. Other drafts
 // may change during disk I/O, so publish only this operation's pack fields.
 writePacks(build){
  const run=async()=>{
   const changes=build();
   if(!changes.length)return;
   const byId=new Map(changes.map(p=>[p.id,p]));
   const before=this.db.packs;
   const added=changes.filter(p=>!before.some(old=>old.id===p.id));
   const snapshotPacks=before.map(p=>byId.get(p.id)??p).concat(added);
   const order=(a,b)=>b.day.localeCompare(a.day)||b.time.localeCompare(a.time);
   if(added.length)snapshotPacks.sort(order);
   const rev=this.revision;
   const snapshot=JSON.parse(JSON.stringify({...this.db,packs:snapshotPacks}));
   try{await this.saveData(snapshot)}catch(err){throw Error('保存失败，原记录仍保留，可重试。')}
   for(const p of changes){
    const original=this.db.packs.find(old=>old.id===p.id);
    if(original)original.reviews=p.reviews;
    else this.db.packs.push(p);
   }
   if(added.length)this.db.packs.sort(order);
   this.saved=rev;
  };
  this.tail=this.tail.catch(()=>{}).then(run);
  return this.tail;
 }
 async changeReview(id,key,update,kind='closure'){
  const updatedMarks=record=>{
   const marks=JSON.parse(JSON.stringify(record.reviews??[]));
   let m=marks.find(m=>m.key===key);
   if(!m){m={key,done:false,statusAt:null,notes:[]};marks.push(m)}
   update(m);
   if(!validReviews(marks))throw Error('批注或完成状态格式不正确。');
   return marks;
  };
  if(kind==='aim'){
   await this.changeTasks(tasks=>{
    const task=tasks.find(t=>t.id===id);
    if(!task)throw Error('找不到这份任务布置。');
    task.reviews=updatedMarks(task);
   });
   return;
  }
  await this.writePacks(()=>{
   const pack=this.db.packs.find(p=>p.id===id);
   if(!pack)throw Error('找不到这份收尾记录。');
   return [{...pack,reviews:updatedMarks(pack)}];
  });
  this.redraw();
 }
 async importPacks(input){
  const items=Array.isArray(input?.packs)?input.packs:[input];
  if(!items.length||!items.every(validPack))throw Error('请选择有效的收尾包文件。');
  await this.writePacks(()=>{
   const changes=new Map(),byId=new Map(this.db.packs.map(p=>[p.id,p]));
   for(const item of items){
    const current=changes.get(item.id)??byId.get(item.id);
    if(!current){changes.set(item.id,item);continue}
    if(!item.reviews?.length)continue;
    const reviews=combineReviews(current.reviews,item.reviews);
    if(JSON.stringify(reviews)!==JSON.stringify(current.reviews??[]))changes.set(item.id,{...current,reviews});
   }
   return [...changes.values()];
  });
  this.select(this.db.packs.find(p=>p.id===items[0].id));
 }
 onunload(){this.reviewEditor?.close();this.aimEditor?.close();this.editor?.close();this.flush().catch(()=>{})}
};
