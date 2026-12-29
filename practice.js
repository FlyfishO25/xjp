const practiceTypes=['单选','多选','填空','判断','简答','论述']

function practice(target){
 const groups=exercises[c],page=$('.page'),article=$('main article')
 const storage='xjp.practice.v1.'+c
 const records=JSON.parse(localStorage.getItem(storage)||'{}')
 const letters='ABCDEF'
 const id=(t,j)=>t+'-'+j
 const completed=t=>groups[t].filter((_,j)=>records[id(t,j)]?.ok!==undefined).length
 const total=groups.flat().length
 let type=Array.isArray(target)?target[0]:Number(localStorage.getItem(storage+'.type'))||0
 const instructions=[
  '选择一项，即时核对。','选齐后提交，全部选对才算正确。',
  '按顺序填写，多个空用分号隔开。可对照参考答案自评。',
  '判断正误，即时核对。','先写下思路，再对照参考答案自评。','先写下思路，再对照参考答案自评。'
 ]
 $('aside').innerHTML='<small>配套练习 · 全书 '+exercises.flat(2).length+' 题</small>'+
  exercises.map((chapter,i)=>btn(names[i],'go(6,'+i+')',i===c)).join('')
 $('aside .sel').scrollIntoView({block:'nearest'})
 page.classList.add('practice')
 page.innerHTML=`<div class="row"><small>教材配套练习 · 2023 升级版</small><button onclick="go(1,c)">查看教材 ↗</button></div>
  <h1>${names[c]}</h1>
  <div class="practiceStats"><small></small><progress aria-label="本章练习进度" max="${total}"></progress></div>
  <div class="practiceTypes" role="group" aria-label="练习题型">${groups.map((_,t)=>
   `<button data-type="${t}">${practiceTypes[t]}<span></span></button>`).join('')}</div>
  <div class="row quizBar"><small id="practiceTip"></small><button id="resetPractice">重练本题型</button></div>
  <div id="practiceList"></div><div class="row"><small>答案据原卷整理，记录仅保存在本机。</small><button id="nextPractice"></button></div>`

 function update(){
  const count=groups.reduce((sum,group,t)=>{
   $(`[data-type="${t}"] span`).textContent=completed(t)+' / '+group.length
   return sum+completed(t)
  },0)
  const correct=Object.values(records).filter(r=>r.ok).length
  $('.practiceStats small').textContent=`本章已完成 ${count} / ${total}　答对 ${correct}`
  $('.practiceStats progress').value=count
  $('#resetPractice').disabled=!groups[type].some((_,j)=>records[id(type,j)])
 }
 function save(){
  localStorage.setItem(storage,JSON.stringify(records))
  update()
 }
 function question(item,j){
  const {q,a,options,note,source}=item,key=id(type,j)
  const row=document.createElement('section')
  row.className='question'
  row.innerHTML=`<h3>${num(j+1)}　${escapeNote(q)}</h3><div class="work"></div>
   <div class="response" role="status"></div><div class="row actions"></div>`
  const work=row.querySelector('.work'),response=row.querySelector('.response'),actions=row.querySelector('.actions')
  const record=records[key]||{value:''}
  function storeAnswer(){
   records[key]=record
   save()
  }
  function action(label,fn,primary=false){
   const button=document.createElement('button')
   button.textContent=label
   if(primary)button.className='submit'
   button.onclick=fn
   actions.append(button)
   return button
  }
  function answer(ok){
   record.ok=ok
   storeAnswer()
   render()
  }
  function render(){
   const done=record.ok!==undefined
   const shown=done||record.revealed
   work.replaceChildren()
   actions.replaceChildren()
   response.replaceChildren()
   if(options||type===3){
    const labels=options||['正确','错误']
    const multi=type===1
    work.className='work list'+(type===3?' binary':'')
    const submit=multi&&!done?action('提交答案',()=>answer(record.value===a),true):null
    if(submit)submit.disabled=!record.value
    labels.forEach((label,i)=>{
     const value=options?letters[i]:label
     const picked=record.value.includes(value)
     const button=document.createElement('button')
     button.innerHTML=(options?'<b>'+value+'</b>':'')+'<span>'+escapeNote(label)+'</span>'
     button.setAttribute('aria-pressed',picked)
     if(done){
      button.disabled=true
      if(a.includes(value))button.className='good'
      else if(picked)button.className='bad'
     }else button.onclick=()=>{
      if(!multi){record.value=value;answer(value===a);return}
      const selected=button.getAttribute('aria-pressed')==='true'
      record.value=selected?record.value.replace(value,''):[...record.value,value].sort().join('')
      button.setAttribute('aria-pressed',!selected)
      submit.disabled=!record.value
      storeAnswer()
     }
     work.append(button)
    })
   }else{
    const field=document.createElement('textarea')
    field.rows=type===2?2:4
    field.placeholder=type===2?'输入答案':'写下你的思路（可选）'
    field.setAttribute('aria-label',practiceTypes[type]+'第'+(j+1)+'题作答')
    field.value=record.value
    field.readOnly=!!shown
    field.oninput=()=>{record.value=field.value;storeAnswer()}
    work.append(field)
    if(!shown)action('核对答案',()=>{
     const normalize=s=>s.normalize('NFKC').replace(/[\s，,。；;、]/g,'')
     if(type===2&&normalize(record.value)===normalize(a)){answer(true);return}
     record.revealed=true
     storeAnswer()
     render()
    },true)
    else if(!done){
     action('需要复习',()=>answer(false))
     action('答对了',()=>answer(true),true)
    }
   }
   if(shown){
    const status=done?(record.ok?'✓ 回答正确':'需要复习'):'请对照参考答案自评'
    response.innerHTML=`<strong class="${done&&record.ok?'right':''}">${status}</strong>`+
     (options||type===3?`　你的答案 ${escapeNote(record.value)} · 参考答案 ${a}`:
      `<div class="answer">${escapeNote(a)}</div>`)+
     (note?`<small>校订说明　${escapeNote(note)}</small>`:'')
    if(source){
     const paragraph=text[c].findIndex(([,s])=>s.includes(source))
     if(paragraph>=0)action('对照教材原文 ↗',()=>go(1,c,paragraph))
    }
    if(done)action('重做本题',()=>{
     delete records[key]
     save()
     const fresh=question(item,j)
     row.replaceWith(fresh)
     fresh.querySelector('button,textarea').focus({preventScroll:true})
     fresh.scrollIntoView({block:'nearest'})
    })
   }
  }
  render()
  return row
 }
 function show(t,j){
  type=t
  localStorage.setItem(storage+'.type',type)
  for(const button of page.querySelectorAll('[data-type]')){
   button.setAttribute('aria-pressed',Number(button.dataset.type)===type)
   button.onclick=()=>show(Number(button.dataset.type))
  }
  $('#practiceTip').textContent=instructions[type]
  $('#practiceList').replaceChildren(...groups[type].map(question))
  update()
  const next=$('#nextPractice')
  next.hidden=type===groups.length-1&&c===exercises.length-1
  next.textContent=type<groups.length-1?'下一组 · '+practiceTypes[type+1]+' →':'下一章 →'
  next.onclick=()=>type<groups.length-1?show(type+1):go(6,c+1,[0])
  article.scrollTop=0
  if(j!==undefined){
   const item=$('#practiceList').children[j]
   item.classList.add('located')
   item.scrollIntoView({block:'start'})
  }
 }
 $('#resetPractice').onclick=()=>{
  if(!confirm('清除本章'+practiceTypes[type]+'题的作答和草稿，重新练习？'))return
  groups[type].forEach((_,j)=>delete records[id(type,j)])
  save()
  show(type)
 }
 show(type,Array.isArray(target)?target[1]:undefined)
}
