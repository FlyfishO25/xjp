const $=s=>document.querySelector(s),main=$('main'),find=$('#find')
const mobile=matchMedia('(max-width:850px), (max-width:1024px) and (max-height:540px)')
const menuButton=$('#menu'),results=$('#results')
function setMenu(open){
 const aside=$('aside')
 if(!aside)return
 aside.classList.toggle('open',open)
 menuButton.setAttribute('aria-expanded',open)
 menuButton.setAttribute('aria-label',open?'关闭目录':'打开目录')
 main.querySelector('article').inert=open
 if(open){
  const current=aside.querySelector('.sel')||aside.querySelector('button')
  current?.focus({preventScroll:true})
  current?.scrollIntoView({block:'nearest'})
 }else if(mobile.matches)menuButton.focus({preventScroll:true})
}
menuButton.onclick=()=>setMenu(!$('aside.open'))
mobile.addEventListener('change',()=>{if($('aside.open'))setMenu(false)})
$('nav').onclick=e=>{
 const button=e.target.closest('[data-mode]')
 if(button)go(+button.dataset.mode)
}
const short='导论 中国特色社会主义 中国式现代化 党的领导 人民立场 改革开放 高质量发展 教育科技人才 人民民主 依法治国 文化强国 社会建设 生态文明 国家安全 国防军队 祖国统一 大国外交 从严治党'.split(' ')
const names=book.map(x=>x.name).concat('结语','后记'),num=i=>String(i).padStart(2,'0')
const btn=(s,fn,on=false)=>'<button class="'+(on?'sel':'')+'" onclick="'+fn+'">'+s+'</button>'
let mode=0,c=Number(localStorage.chapter)||0,track=0,size=Number(localStorage.size)||19
const tests=paper.split(/\n\d+\.\n/).slice(1).map(x=>x.split(/\n+[A-D]\.\n/)),key='DBBBBCBCBC'
const text=chapters.map((ch,i)=>{
 if(!i)for(let [j,start] of [[2,'习近平新时代中国特色社会主义思想，从理论和实践'],[5,'学习贯彻习近平新时代中国特色社会主义思想，是全党']])ch.html=ch.html.replace('<p>'+start,'<h2>'+book[0].sections[j]+'</h2><p>'+start)
 let d=document.createElement('div');d.innerHTML=ch.html
 return [...d.querySelectorAll('h2,h3,p,li')].map(e=>[e.tagName,e.textContent])
})
function go(m,i=c,n=-1){
 closeSearch();leaveReview();leaveReading()
 if(mode!==0&&m!==0)lastMap=null
 releaseMap();mode=m;c=m==2?Math.min(17,Math.max(1,i)):m==0||m==6?Math.min(17,i):i
 const hash=m===5?'#review':m===6?'#practice':''
 if((hash||['#review','#practice'].includes(location.hash))&&location.hash!==hash){
  try{history.replaceState(null,'',location.pathname+location.search+hash)}catch{}
 }
 localStorage.chapter=c;main.className=m==0?'graph':''
 for(const button of document.querySelectorAll('nav button')){
  const selected=+button.dataset.mode===mode
  button.classList.toggle('sel',selected)
  if(selected)button.setAttribute('aria-current','page')
  else button.removeAttribute('aria-current')
 }
 menuButton.hidden=![1,2,4,5,6].includes(m)
 menuButton.setAttribute('aria-expanded','false')
 menuButton.setAttribute('aria-label','打开目录')
 main.innerHTML=(menuButton.hidden?'':'<aside></aside><div class="menuShade" onclick="setMenu(false)"></div>')+'<article><div class="page"></div></article>'
 main.scrollTop=0
 if(m==1||m==2){
 $('aside').innerHTML='<small>'+(m==1?'全书目录':'课后思考 · 67 题')+'</small>'+names.map((s,j)=>m==2&&!chapters[j].qs.length?'':btn(s,'go('+m+','+j+')',c==j)+(j==c&&m==1?text[j].map(([tag,t],k)=>tag=='H2'?btn('<small>'+t+'</small>','jump('+k+')'):'').join(''):'')).join('')
 $('aside .sel')?.scrollIntoView({block:'nearest'})
 }
 ;[graph,read,review,quiz,listen,studyRoom,practice][m](n)
}
function jump(k){if($('aside.open'))setMenu(false);document.querySelectorAll('.reader h2,.reader h3,.reader p,.reader li')[k]?.scrollIntoView()}
function resize(d){size=Math.max(15,Math.min(28,size+d));localStorage.size=size;document.body.style.setProperty('--size',size+'px')}
function read(n){
 resize(0)
 $('.page').innerHTML='<div class="row"><small>教材原文　/　'+num(c)+'</small><button aria-label="减小字号" onclick="resize(-1)">A−</button><button aria-label="增大字号" onclick="resize(1)">A+</button></div><div class="readLinks">'+btn('教材导学','go(0,c,-2)')+(chapters[c].qs.length?btn('课后题','go(2)'):'')+'</div><div class="reader">'+chapters[c].html+'</div>'+(c<19?btn('下一篇　'+names[c+1]+' →','go(1,c+1)'):'')
 if(chapters[c].qs.length){
  document.querySelectorAll('.reader li').forEach(li=>{
   let j=chapters[c].qs.indexOf(li.textContent)
   if(j>=0)li.innerHTML=light(li.textContent,cues[questionList.findIndex(q=>q.i===c&&q.j===j)][0])+btn('练习 ↗','go(2,c,'+j+')')
  })
 }
 mountReading()
 if(n>=0){
  jump(n)
  const el=document.querySelectorAll('.reader h2,.reader h3,.reader p,.reader li')[n]
  el?.classList.add('located')
  if(lastMap?.c===c&&lastMap.active>=0)$('article').insertAdjacentHTML('beforeend','<button class="backMap" onclick="go(0,c,lastMap.active)">← 返回知识点</button>')
 }
}
function fromQuestion(i,j,k){
 go(1,i,k)
 const target=$('.reader [data-question="'+j+'"]')
 if(target)target.scrollIntoView({block:'center'})
 $('article').insertAdjacentHTML('beforeend',`<button class="backMap" onclick="go(2,${i},${j});document.querySelectorAll('.reveal')[${j}].open=true">← 返回课后题</button>`)
}
function sourceLink(j,i){
 const refs=['','1213','1122','1223','1223','1223','1234','1234','1234','1123','12344','123','123','1122','1233','123','12333','1234']
 let k=text[i].map(([tag],i)=>tag=='H2'?i:-1).filter(i=>i>=0)[refs[i][j]-1]
 let idx=atlas[i].groups.flatMap(g=>g.nodes).findIndex(n=>n.title===topicRefs[i][j])
 return btn('↗ 对照原文 · '+text[i][k][1],'fromQuestion('+i+','+j+','+k+')')+btn('◎ 图谱 · '+topicRefs[i][j],'go(0,'+i+','+idx+')')
}
const questionList=chapters.flatMap((ch,i)=>ch.qs.map((q,j)=>({q,i,j,id:i+'_'+j})))
function cuesFor(i){
 return [...new Set(questionList.flatMap((q,k)=>q.i===i?cues[k].flat():[]))].filter(w=>w.length>2).sort((x,y)=>y.length-x.length)
}
// Only link to paragraphs that share a substantial literal phrase with the point.
function related(i,t){
 let a=clean(t).replace(/[\s，。、“”]/g,'')
 let best=-1,max=0
 text[i].forEach(([tag,p],j)=>{
  if(tag!='P')return
  p=p.replace(/[\s，。、“”]/g,'')
  let score=0
  for(let k=0;k<=a.length-7;k++)if(p.includes(a.slice(k,k+7)))score++
  if(score>max){best=j;max=score}
 })
 return max>=Math.max(1,(a.length-6)*.27)?best:-1
}
let marked=JSON.parse(localStorage.xjpReview||'{}'),onlyWeak=false
function rate(id,value){
 marked[id]=marked[id]===value?'':value
 const times=JSON.parse(localStorage.xjpRatingTimes||'{}')
 times[id]=Date.now()
 localStorage.xjpRatingTimes=JSON.stringify(times)
 localStorage.xjpReview=JSON.stringify(marked)
 if(onlyWeak){showWeak();return}
 updateRating()
}
function updateRating(){
 document.querySelectorAll('[data-rate]').forEach(el=>{
  el.setAttribute('aria-pressed',marked[el.dataset.id]===el.dataset.rate)
 })
 let done=questionList.filter(q=>marked[q.id]=='yes').length
 let weak=questionList.filter(q=>marked[q.id]=='again').length
 $('#progress').innerHTML='<small>全书已掌握 '+done+' / 67</small><progress aria-label="全书掌握进度" max="67" value="'+done+'"></progress>'+btn(onlyWeak?'返回本章':'待复习 · '+weak,onlyWeak?'review()':'showWeak()',onlyWeak)
}
function showWeak(){review(-1,true)}
function cloze(button){
 const box=button.closest('.reveal')
 const hide=button.getAttribute('aria-pressed')!=='true'
 button.setAttribute('aria-pressed',hide)
 button.textContent=hide?'显示全部':'遮住关键词'
 box.querySelectorAll('mark.ink').forEach(el=>{
  el.classList.toggle('blank',hide)
  el.tabIndex=hide?0:-1
  el.setAttribute('role',hide?'button':'mark')
  el.setAttribute('aria-label',hide?'揭开关键词':el.textContent)
  el.onclick=()=>{
   if(!el.classList.contains('blank'))return
   el.classList.remove('blank')
   el.setAttribute('aria-label',el.textContent)
   if(!box.querySelector('.blank'))cloze(button)
  }
  el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();el.click()}}
 })
}
function review(n=-1,weak=false){
 onlyWeak=weak
 let ids=questionList.map((q,k)=>k).filter(k=>weak?marked[questionList[k].id]=='again':questionList[k].i===c)
 $('.page').innerHTML='<div class="row" id="progress"></div><h1>'+(weak?'待复习':names[c])+'</h1><p class="muted">先用自己的话回答，再展开核对。参考要点依教材整理，非出版社标准答案。</p>'+
 (ids.length?'':'<p>暂无待复习题目。展开答案后可以标记「再背一次」。</p>')+ids.map(k=>{
  const {q,i,j,id}=questionList[k]
  return `<section class="question card"><small>${short[i]}　/　${num(j+1)}</small><h3>${light(q,cues[k][0])}</h3>
  <details class="draft"><summary>写下我的思路</summary><textarea aria-label="我的答题思路" rows="3" placeholder="在此输入，自动保存在本机" oninput="localStorage['draft${id}']=this.value" id="draft${id}"></textarea></details>
  <details class="reveal"><summary><span>核对参考要点</span></summary>
  <button class="cloze" aria-pressed="false" onclick="cloze(this)">遮住关键词</button>
  <div class="answer">${answers[i][j].split(/(?<=。)/).map(t=>'<p>'+light(t,cues[k][1])+'</p>').join('')}</div>
  <div class="source">${sourceLink(j,i)}</div><div class="row">${[['again','再背一次'],['yes','已掌握']].map(([v,label])=>`<button data-rate="${v}" data-id="${id}" onclick="rate('${id}','${v}')">${label}</button>`).join('')}</div></details></section>`
 }).join('')+(!weak&&c<17?'<p>'+btn('下一章 →','go(2,c+1)')+'</p>':'')
 updateRating()
 main.querySelectorAll('textarea').forEach(e=>e.value=localStorage[e.id]||'')
 $('article').scrollTop=0
 if(n>=0){
  let el=document.querySelectorAll('.card')[n]
  el?.scrollIntoView();el?.classList.add('located')
 }
}
let choices=JSON.parse(localStorage.choices||'{}')
function choose(j,k){
 choices[j]=k
 localStorage.choices=JSON.stringify(choices)
 showChoice(j)
 updateScore()
}
function showChoice(j){
 const row=document.querySelectorAll('.question.list')[j]
 const correct='ABCD'.indexOf(key[j])
 row.querySelectorAll('button').forEach((button,k)=>{
  const picked=choices[j]===k
  button.classList.toggle('good',k===correct)
  button.classList.toggle('bad',picked&&k!==correct)
  button.setAttribute('aria-pressed',picked)
 })
 row.querySelector('small').textContent=(choices[j]===correct?'正确':'再想一想')+'　·　参考选项 '+key[j]
}
function updateScore(){
 const score=tests.filter((_,j)=>'ABCD'[choices[j]]===key[j]).length
 $('#score').textContent='完成 '+Object.keys(choices).length+' / 10　 得分 '+score*10+' / 100'
}
function quiz(){
 $('.page').innerHTML=`<small>学思政　/　单选题　·　每题 10 分</small><h1>习题测验</h1>
  <p class="muted">各章试卷相同，已合并为一套。作答后即时显示按教材整理的参考选项。</p>
  <div class="row quizBar"><small id="score"></small><button id="restart">重新练习</button></div>`+
  tests.map(([title,...opts],j)=>`<section class="question list">
   <h3>${num(j+1)}　${light(title,[quizCues[j]])}</h3>
   ${opts.map((s,k)=>`<button aria-pressed="false" onclick="choose(${j},${k})"><b>${'ABCD'[k]}</b><span>${s}</span></button>`).join('')}
   <small role="status"></small></section>`).join('')
 $('#restart').onclick=()=>{choices={};localStorage.removeItem('choices');quiz()}
 tests.forEach((_,j)=>{if(j in choices)showChoice(j)})
 updateScore()
}
function listen(){
 let titles=['“看不见的手”和“看得见的手”都要用好','保持战略定力，抓细抓实各项防疫工作'],t=tracks[track]
 $('aside').innerHTML='<small>资源中心　/　语音伴读</small>'+titles.map((s,j)=>btn(s,'track='+j+';go(4)',j==track)).join('')
 let lines=[...t.lines.split('\n学习')[0].matchAll(/(\d+:\d+:\d+)\s+([\s\S]*?)(?=\d+:\d+:\d+|$)/g)]
 $('.page').innerHTML='<small>'+t.title+'</small><h1>'+titles[track]+'</h1><p class="muted">平台 AI 字幕，可能存在误听。点击句子定位播放。</p><audio controls aria-label="伴读播放器" src="'+t.file+'"></audio><div class="list transcript">'+lines.map(([,time,s])=>'<button data-sec="'+time.split(':').reduce((a,b)=>a*60+Number(b),0)+'" onclick="seek(this)"><span class="time">'+time.replace(/^00:/,'')+'</span><span>'+s+'</span></button>').join('')+'</div>'
 let player=$('audio'),rows=[...document.querySelectorAll('[data-sec]')]
 let current
 player.ontimeupdate=()=>{
  const active=rows.filter(e=>+e.dataset.sec<=player.currentTime).at(-1)
  if(current===active)return
  current?.classList.remove('sel')
  current?.removeAttribute('aria-current')
  current=active
  active?.classList.add('sel')
  active?.setAttribute('aria-current','true')
 }
}
function seek(e){$('audio').currentTime=+e.dataset.sec;$('audio').play()}
function openSearch(){
 if($('aside.open'))setMenu(false)
 $('header').classList.add('searching')
 $('#openSearch').setAttribute('aria-expanded','true')
 find.focus()
}
function closeSearch(){
 const restore=$('header').classList.contains('searching')
 $('header').classList.remove('searching')
 $('#openSearch').setAttribute('aria-expanded','false')
 find.value='';find.blur()
 main.inert=false;results.hidden=true
 results.firstElementChild.replaceChildren()
 if(restore&&mobile.matches)$('#openSearch').focus({preventScroll:true})
}
$('#openSearch').onclick=openSearch
$('#cancelSearch').onclick=closeSearch
find.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)find.blur()}
find.oninput=()=>{
 const term=find.value.trim()
 results.hidden=!term;main.inert=!!term
 if(!term){
  results.firstElementChild.replaceChildren()
  if(!mobile.matches)$('header').classList.remove('searching')
  return
 }
 $('header').classList.add('searching')
 results.scrollTop=0
 let count=0,html=''
 atlas.forEach((g,i)=>g.groups.flatMap(a=>a.nodes).forEach((node,j)=>{
  let hit=[node.title,...node.items].find(x=>x.includes(term))
  if(hit){html+=btn('<small>图谱 · '+short[i]+' / '+node.title+'</small><br>'+light(hit,[term]),'go(0,'+i+','+j+')');count++}
 }))
 text.forEach((arr,i)=>{
 let items=''
 function match(s,fn,label=''){
 let k=s.indexOf(term);if(k<0)return
 items+=btn(label+(k>25?'…':'')+escapeNote(s.slice(Math.max(0,k-25),k))+'<mark>'+escapeNote(term)+'</mark>'+escapeNote(s.slice(k+term.length,k+term.length+45)),fn);count++
 }
 chapters[i].qs.forEach((q,j)=>match(q+'　'+answers[i][j],'go(2,'+i+','+j+')'))
 exercises[i]?.forEach((group,t)=>group.forEach(({q,options},j)=>
  match([q,...(options||[])].join('　'),`go(6,${i},[${t},${j}])`,`<small>练习 · ${practiceTypes[t]} ${j+1}</small><br>`)
 ))
 arr.forEach(([,s],j)=>match(s,'go(1,'+i+','+j+')'))
 if(items)html+='<h3>'+names[i]+'</h3>'+items
 })
 results.firstElementChild.innerHTML='<small role="status">图谱、教材、课后题与练习　/　'+count+' 处匹配</small>'+(html||'<p>没有找到匹配内容，试试更短的关键词。</p>')
}
document.onkeydown=e=>{
 if(e.defaultPrevented||document.querySelector('dialog[open]'))return
 if(e.key==='/'&&!e.target.matches('input,textarea,select')){e.preventDefault();openSearch()}
 if(e.key==='Escape'){
  if($('header.searching')||e.target===find)closeSearch()
  else if($('aside.open'))setMenu(false)
 }
}
go(location.hash==='#review'?5:location.hash==='#practice'?6:0)
