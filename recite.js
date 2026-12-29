// A list check is deliberately independent from the card's due date.
let leaveReview=()=>{},returnStudy=null
const recallStateKey='xjp.study.v2'
const DAY=86400000
function collectTopics(){
 const cards=[]
 prompts.forEach((list,ch)=>list.forEach((front,index)=>{
  const rows=passages[ch].filter(row=>row[4]===index)
  const [,,q,g]=rows[0]
  const topic=g<0?'结语':atlas[ch].groups.flatMap(x=>x.nodes)[g].title
  // Keep the explanation with each principle, not as a separate numbered principle.
  const points=[],anchors=[],outline=[]
  rows.forEach(r=>{
   if(r[5]!=null&&r[5]<points.length){
    points[r[5]]+='。'+r[1]
   }else{
    points.push(r[1]);anchors.push(passages[ch].indexOf(r))
    if(r[5]!=null)outline.push(r[1].split('。')[0])
   }
  })
  cards.push({ch,index,id:'c'+ch+'-'+index,front,topic,q,kind:q<0?'graph':'exam',points,anchors,outline})
 }))
 const books=new Map()
 for(const note of JSON.parse(localStorage.getItem(notebookKey)||'[]')){
  let {ch,start,end,quote}=note
  if(!books.has(ch)){
   const d=document.createElement('div');d.innerHTML=chapters[ch].html
   for(let el of d.querySelectorAll('li'))if(chapters[ch].qs.includes(el.textContent))el.append('练习 ↗')
   const headings=[...d.querySelectorAll('h2,h3')].map(el=>{
    let r=document.createRange();r.setStart(d,0);r.setEndBefore(el)
    return {at:r.toString().length,label:el.textContent}
   })
   books.set(ch,{raw:d.textContent,headings})
  }
  const {raw,headings}=books.get(ch)
  const topic=headings.filter(x=>x.at<=start).at(-1)?.label||short[ch]||names[ch]
  const linked=raw.slice(start,end)===quote
  let front=linked?'…'+raw.slice(Math.max(0,start-35),start)+'【　　】'+raw.slice(end,end+28)+'…':'回忆这段个人划线'
  cards.push({ch,topic,id:'m'+note.id,front,points:[quote],note:note.note,kind:'mine',linked})
 }
 return cards
}
function exportStudy(cards){
 const encode=s=>escapeNote(s).replace(/\r?\n|\r/g,'<br>').replace(/\t/g,' ').replace(/"/g,'&quot;')
 let data=['#separator:tab','#html:true','#tags column:3']
 for(let x of cards){
  const front=encode(names[x.ch])+' · '+encode(x.topic)+'<br>'+encode(x.front)
  const back='<ol>'+x.points.map(t=>'<li>'+encode(t)+'</li>').join('')+'</ol>'+(x.note?'<hr>'+encode(x.note):'')
  data.push([front,back,'习概论::'+num(x.ch)+' '+(x.kind==='mine'?'个人划线':'教材')].join('\t'))
 }
 const link=document.createElement('a')
 link.download='习概论-'+cards.length+'张-Anki.txt'
 link.href=URL.createObjectURL(new Blob([data.join('\n')],{type:'text/plain;charset=utf-8'}))
 link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
}
function studyRoom(request=-1){
 const all=collectTopics().sort((a,b)=>a.ch-b.ch)
 const state=JSON.parse(localStorage.getItem(recallStateKey)||'{}')
 const save=()=>localStorage.setItem(recallStateKey,JSON.stringify(state))
 const stat=x=>state[x.id]||{}
 const done=x=>!!stat(x).done
 const due=x=>!stat(x).due||stat(x).due<=Date.now()
 let scope=all.some(x=>x.ch===c)?c:-1,source='all',filter='all',keyword='',view='list',queue=[],current=0,turned=false,undo=null
 const root=$('.page'),page=$('article')
 main.classList.add('studying')
 const labels={exam:'课后题',graph:'图谱与导学',mine:'我的划线'}
 const count=xs=>xs.filter(done).length+' / '+xs.length
 const part=()=>all.filter(x=>scope===-1||x.ch===scope)
 function matching(){
  const term=keyword.trim()
  return part().filter(x=>(source==='all'||source===x.kind)&&
   (filter==='all'||(filter==='due'?due(x):!done(x)))&&
   (!term||[x.topic,x.front,...x.points,x.note||''].some(s=>s.includes(term))))
 }
 function rail(){
  const y=$('aside').scrollTop
  $('aside').innerHTML='<small>复习范围　·　已勾选 / 总数</small>'+[-1,...names.keys()].map(i=>{
   let group=i<0?all:all.filter(x=>x.ch===i)
   return group.length?`<button class="${scope===i?'sel':''}" data-ch="${i}"><span>${i<0?'全书':num(i)+'　'+(short[i]||names[i])}</span><em>${count(group)}</em></button>`:''
  }).join('')
  $('aside').scrollTop=y
  $('aside').onclick=e=>{
   const el=e.target.closest('[data-ch]')
   if(!el)return
   scope=+el.dataset.ch
   if(scope>=0){c=scope;localStorage.chapter=c}
   keyword='';filter=source='all'
   if($('aside.open'))setMenu(false)
   list()
  }
 }
 function detail(x){
  const canFold=x.outline?.length&&x.outline.every((line,k)=>line.length<x.points[k].length)
  const toggle=canFold?'<button class="foldPoints" data-action="outline" aria-expanded="true">只看提纲</button>':''
  return toggle+'<ol>'+x.points.map((s,k)=>{
    const lead=canFold?x.outline[k]:''
    const body=lead?'<strong>'+escapeNote(lead)+'</strong><span class="explanation">'+escapeNote(s.slice(lead.length))+'</span>':escapeNote(s)
    return `<li>${body} <button class="toText" data-action="text" data-pos="${k}" aria-label="定位原文" title="定位原文">↗</button></li>`
   }).join('')+'</ol>'+
    (x.note?'<blockquote>批注　'+escapeNote(x.note)+'</blockquote>':'')
 }
 function checkBox(x){
  return `<input type="checkbox" aria-label="标记已背诵" data-check="${x.id}" ${done(x)?'checked':''}>`
 }
 function stats(){
  const xs=part(),n=xs.filter(done).length
  $('#studyProgress').innerHTML=`<span>已背 ${n} / ${xs.length}</span><progress aria-label="已背进度" max="${xs.length||1}" value="${n}"></progress><span>到期 ${xs.filter(x=>stat(x).due&&due(x)).length}　新卡 ${xs.filter(x=>!stat(x).due).length}</span>`
 }
 function list(){
  view='list';undo=null
  rail();page.scrollTop=0
  root.innerHTML=`<div class="sTop"><small>复习室　/　知识点清单</small><a href="./习概论复习.apkg" download>下载 Anki 卡包 ↓</a></div>
   <h1>${scope<0?'全书复习':names[scope]}</h1><div id="studyProgress"></div>
   <div class="sControls">
   <select id="source" aria-label="重点来源"><option value="all">全部来源</option><option value="exam">课后题</option><option value="graph">图谱与导学</option><option value="mine">我的划线</option></select>
   <select id="filter" aria-label="进度"><option value="all">全部进度</option><option value="unchecked">未勾选</option><option value="due">到期与新卡</option></select>
   <input type="search" id="studySearch" aria-label="筛选知识点" placeholder="筛选知识点或原句"></div>
   <div class="sActions"><button id="startStudy" class="redBtn">开始抽认</button><button id="ankiOut">导出至 Anki</button><small id="matches"></small></div>
   <div id="topics"></div>
   <p class="muted">勾选记录背诵进度，翻卡评分决定下次复习时间。全书卡包只含教材。导出所选会包含当前筛选范围内的个人划线及批注。</p>`
  $('#source').value=source;$('#filter').value=filter;$('#studySearch').value=keyword
  $('#source').onchange=e=>{source=e.target.value;rows()}
  $('#filter').onchange=e=>{filter=e.target.value;rows()}
  $('#studySearch').oninput=e=>{keyword=e.target.value;rows()}
  $('#startStudy').onclick=()=>start(matching().sort((a,b)=>(stat(a).due||Infinity)-(stat(b).due||Infinity)))
  $('#ankiOut').onclick=()=>exportStudy(matching())
  stats();rows()
 }
 function rows(){
  const xs=matching()
  $('#matches').textContent=xs.length+' 个知识点'
  $('#startStudy').disabled=$('#ankiOut').disabled=!xs.length
  let last=-1
  $('#topics').innerHTML=xs.map(x=>{
   const title=scope<0&&last!==x.ch?'<h3>'+names[x.ch]+'</h3>':''
   last=x.ch
   return title+`<section data-topic="${x.id}">
    <label class="checkTarget">${checkBox(x)}</label><details><summary><span class="sMeta ${x.kind}">${labels[x.kind]}　·　${escapeNote(x.topic)}</span><span>${escapeNote(x.front)}</span></summary>${detail(x)}</details>
    <button data-action="single" title="单独背这张卡">抽认</button></section>`
  }).join('')||'<p class="empty">当前没有匹配的重点。可以调整筛选，或在教材里添加划线。</p>'
 }
 function start(xs){
  queue=xs;current=0;turned=false;undo=null;view='card';card()
 }
 function delays(x){
  let interval=stat(x).days||0
  return [10/1440,Math.max(1,Math.round(interval*1.2)),interval?Math.max(2,Math.round(interval*2.5)):2,interval?Math.max(4,Math.round(interval*3.5)):4]
 }
 function card(){
  rail();page.scrollTop=0
  let x=queue[current]
  root.innerHTML=`<div class="sTop"><button data-action="list">← 知识点清单</button><small>${Math.min(current+1,queue.length)} / ${queue.length}</small><button data-action="undo" ${undo?'':'disabled'}>撤销评分</button></div>`
  if(!x){
   root.insertAdjacentHTML('beforeend','<div class="flip"><h2>这轮背完了</h2><p>本轮共复习 '+queue.length+' 张。稍后可筛选「到期与新卡」再练。</p><button class="redBtn" data-action="list">返回清单</button></div>')
   return
  }
  root.insertAdjacentHTML('beforeend',`<div class="flip" data-topic="${x.id}">
   <small>${names[x.ch]}　/　${escapeNote(x.topic)}</small>
   <h2>${escapeNote(x.front)}</h2>
   ${turned?'<div class="sAnswer">'+detail(x)+'</div><label>'+checkBox(x)+' 已背诵</label>':'<button class="redBtn" data-action="flip">显示答案 <kbd>空格</kbd></button>'}
   </div>
   ${turned?'<div class="grades">'+delays(x).map((d,k)=>`<button data-grade="${k}"><kbd>${k+1}</kbd> ${['重来','困难','良好','简单'][k]}<small>${k?d+' 天':'10 分钟'}</small></button>`).join('')+'</div>':''}
   <div class="sBottom"><button data-action="prev" ${!current?'disabled':''}>上一张</button><button data-action="text" data-topic="${x.id}">定位原文 ↗</button><button data-action="skip">跳过 →</button></div>`)
 }
 function grade(k){
  const x=queue[current]
  if(!x||!turned)return
  const days=delays(x)[k]
  undo={at:current,old:{...stat(x)}}
  state[x.id]={...stat(x),due:Date.now()+Math.round(days*DAY),days:days<1?0:days,gradedAt:Date.now()}
  save();current++;turned=false;card()
 }
 function backToText(x,k){
  const scroll=page.scrollTop
  returnStudy={scope,source,filter,keyword,view,ids:queue.map(y=>y.id),current,turned,scroll,id:x.id}
  go(1,x.ch)
  if(x.kind!=='mine'&&$('#inkToggle').getAttribute('aria-pressed')==='false')$('#inkToggle').click()
  const target=x.kind==='mine'?[...document.querySelectorAll('[data-notes]')].find(el=>el.dataset.notes.split(',').includes(x.id.slice(1))):document.querySelector('[data-auto="'+x.anchors[k]+'"]')
  if(target){target.scrollIntoView({block:'center'});target.classList.add('located')}
  else alert('原文位置已变化，请在我的笔记里查看摘录。')
  $('article').insertAdjacentHTML('beforeend','<button class="backMap" onclick="go(5,c,-2)">← 返回复习室</button>')
 }
 root.onchange=e=>{
  const id=e.target.dataset.check
  if(!id)return
  state[id]={...state[id],done:e.target.checked,checkedAt:Date.now()};save();rail()
  if(view==='list'){stats();if(filter==='unchecked')rows()}
 }
 root.onclick=e=>{
  let b=e.target.closest('button')
  if(!b)return
  const x=all.find(t=>t.id===b.closest('[data-topic]')?.dataset.topic)
  if(b.dataset.grade!=null)return grade(+b.dataset.grade)
  switch(b.dataset.action){
   case 'outline':{
    const expand=b.getAttribute('aria-expanded')==='false'
    b.setAttribute('aria-expanded',expand)
    b.textContent=expand?'只看提纲':'展开解释'
    break
   }
   case 'single': start([x]);break
   case 'text': backToText(x,+b.dataset.pos||0);break
   case 'flip':turned=true;card();break
   case 'list':list();break
   case 'prev':case 'skip':current+=b.dataset.action==='skip'?1:-1;turned=false;card();break
   case 'undo':
    if(!undo)return
    current=undo.at
    const item=queue[current]
    state[item.id]={...undo.old,done:done(item),checkedAt:stat(item).checkedAt,gradedAt:Date.now()}
    undo=null;save();turned=true;card();break
  }
 }
 function key(e){
  if(document.querySelector('dialog[open],aside.open,header.searching'))return
  if(view!=='card'||e.metaKey||e.ctrlKey||e.altKey||e.target.matches('input,textarea,select'))return
  if(e.key==='Escape'){e.preventDefault();list()}
  if(e.code==='Space'&&!e.target.closest('button')&&!turned&&queue[current]){e.preventDefault();turned=true;card()}
  if(!e.repeat&&/^[1-4]$/.test(e.key))grade(Number(e.key)-1)
 }
 document.addEventListener('keydown',key,true)
 leaveReview=()=>{document.removeEventListener('keydown',key,true);leaveReview=()=>{}}
 if(request>=0)start(all.filter(x=>x.ch===c&&x.index===request))
 else if(request===-2&&returnStudy){
  const r=returnStudy
  ;({scope,source,filter,keyword,view,current,turned}=r)
  queue=r.ids.map(id=>all.find(x=>x.id===id)).filter(Boolean)
  if(view==='card'&&queue.length)card()
  else{list();const el=root.querySelector('[data-topic="'+r.id+'"] details');if(el)el.open=true}
  page.scrollTop=r.scroll;returnStudy=null
 }else list()
 $('aside .sel')?.scrollIntoView({block:'nearest'})
}
