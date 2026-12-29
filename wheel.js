// 每章保留原图的两种阅读方向。左半圈顺着教材问题链，右半圈由背景到教学内容。
let releaseMap=()=>{},recall=false,lastMap=null
const circlePoint=(a,r)=>[r*Math.sin(a),-r*Math.cos(a)]
const coord=(a,r)=>circlePoint(a,r).join(' ')
const arc=(a,b,r)=>'M'+coord(a,r)+' A'+r+' '+r+' 0 0 '+(b>a?1:0)+' '+coord(b,r)
function ring(a,b,r,R){
 return arc(a,b,R)+' L'+coord(b,r)+' A'+r+' '+r+' 0 0 '+(a>b?1:0)+' '+coord(a,r)+' Z'
}
function linesOf(s,width){
 const count=Math.ceil(s.length/width),len=Math.ceil(s.length/count)
 return Array.from({length:count},(_,i)=>s.slice(i*len,i*len+len))
}
function stacked(s,len,size){
 let lines=linesOf(s,len)
 return lines.map((t,i)=>'<text y="'+((i-(lines.length-1)/2)*size*1.15)+'" font-size="'+size+'">'+t+'</text>').join('')
}
const clean=s=>s.replace(/^\s*\d+\s*[.．、]\s*/,'').trim()
function graph(n){
 let chapter=atlas[c],nodes=chapter.groups.flatMap(g=>g.nodes),groups=chapter.groups
 let active=-1,selected=-1,cam={x:0,y:0,z:1},W,H,S,small,drawTask=0
 main.innerHTML=`<div class="chapterbar">
 <button class="catalog" aria-expanded="false" aria-controls="catalog" aria-label="章节目录，当前为${names[c]}">
 <span>章节目录</span><b>${short[c]}</b><svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg></button>
 <strong>${names[c]}</strong>
 <div class="step"><button aria-label="上一章" title="上一章" ${!c?'disabled':''} onclick="go(0,c-1)">‹</button><span>${num(c+1)} / 18</span><button aria-label="下一章" title="下一章" ${c===17?'disabled':''} onclick="go(0,c+1)">›</button></div>
 <button id="recall" aria-label="背诵模式" aria-pressed="${recall}"><i></i>背诵<span>模式</span></button>
 </div>
 <div class="stage">
 <svg class="network" aria-label="本章知识图谱" xmlns="http://www.w3.org/2000/svg"><defs>
 <linearGradient id="red" x2="0.6" y2="1"><stop stop-color="#de5a27"/><stop offset="1" stop-color="#b42d1d"/></linearGradient>
 <linearGradient id="blue" x2=".6" y2="1"><stop stop-color="#487ed0"/><stop offset="1" stop-color="#2351a0"/></linearGradient>
 </defs><g id="net"></g></svg>
 <div id="conceptList" class="mobileList" aria-label="本章知识点">${groups.slice(2).concat(groups.slice(0,2)).map(g=>'<section><b>'+g.title+'</b>'+g.nodes.map(node=>'<button data-open="'+nodes.indexOf(node)+'">'+node.title+'</button>').join('')+'</section>').join('')}</div>
 <div class="tip" hidden></div>
 <div class="dock"><span class="help">拖动平移　·　捏合缩放　·　点击节点展开</span>
 <div class="tools"><button title="缩小" id="less">−</button><button id="scale" title="恢复全图" aria-label="恢复全图">100%</button><button title="放大" id="more">＋</button><button id="fit" aria-label="恢复全图" title="恢复全图"><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/></svg></button></div>
 <button id="listSize" aria-controls="conceptList" aria-expanded="false">展开清单</button>
 <button class="openGuide">教材导学<span> ↗</span></button></div>
 <section id="popup" hidden></section>
 <div class="shade" hidden></div><div id="catalog" hidden>${book.map((b,i)=>btn(b.name,'go(0,'+i+')',i==c)).join('')}</div>
 </div>`
 const v=$('.network'),net=$('#net'),tip=$('.tip'),panel=$('#popup'),catalog=$('#catalog')
 const listButton=$('#listSize'),list=$('.mobileList')
 function expandList(open){
  list.classList.toggle('full',open)
  listButton.setAttribute('aria-expanded',open)
  listButton.textContent=open?'收起清单':'展开清单'
  v.inert=open
  $('.tools').inert=open
 }
 listButton.onclick=()=>expandList(!list.classList.contains('full'))
 const hint=()=>{$('.help').textContent=recall?'先回忆，再点虚线查看原句':'拖动平移　·　捏合缩放　·　点击节点展开'}
 hint()
 function menu(open){
  catalog.hidden=$('.shade').hidden=!open
  $('.catalog').setAttribute('aria-expanded',open)
  if(open&&!panel.hidden)close()
  v.inert=open||list.classList.contains('full')
  $('.dock').inert=list.inert=open
  const target=open?catalog.querySelector('.sel'):$('.catalog')
  target.focus({preventScroll:true})
  if(open)target.scrollIntoView({block:'nearest'})
 }
 $('.catalog').onclick=()=>menu(catalog.hidden);$('.shade').onclick=()=>menu(false)
 function render(){
  W=v.clientWidth;H=v.clientHeight
  if(!W||!H)return
  small=getComputedStyle(list).display!=='none'
  if(!small&&list.classList.contains('full')){
   expandList(false)
   v.inert=active>=0||!catalog.hidden
  }
  S=small?Math.min(H,W)/640:Math.min(H/820,W/1510)
  let radius=236,bands='',stems='',dots='',leaves='',defs='',half=W/(2*S)-26
  const font=Math.min(23,Math.max(15,13.6/S)),lh=font*1.55
  for(const side of [-1,1]){
   const branch=side==1?groups.slice(0,2):groups.slice(2)
   const count=branch.flatMap(g=>g.nodes).length
   const step=Math.PI/count
   let place=0,labels=[]
   for(const g of branch){
    let gi=groups.indexOf(g),start=step*place+.007,end=step*(place+g.nodes.length)-.007
    const a=side*start,b=side*end,mid=(start+end)/2
    let rev=(side>0)==(mid>Math.PI/2)
    let name=g.title.replace('如何推动构建人类命运共同体','人类命运共同体').replace('新时代中国特色大国外交如何展开','外交如何展开').replace('新时代对外工作的根本遵循是什么','根本遵循')
    let fs=Math.min(19,137*(end-start)/(name.length+.4))
    let id='sector'+gi
    defs+='<path id="'+id+'" d="'+arc(rev?b:a,rev?a:b,141)+'"/>'
    bands+=`<g class="sector" data-group="${gi}" tabindex="0" role="button" aria-label="${g.title}"><path fill="${gi%2?'#feeadf':'#fce0d1'}" d="${ring(a,b,117,292)}"/><path fill="${gi%2?'#facdbc':'#f7beaa'}" d="${ring(a,b,117,165)}"/><text font-size="${fs}" letter-spacing="${fs>=18?2:0}"><textPath href="#${id}" startOffset="50%">${name}</textPath></text></g>`
    for(const node of g.nodes){
     let idx=nodes.indexOf(node),angle=(place+++.5)*step*side
     let [x,y]=circlePoint(angle,radius),r=Math.min(small?45:37,step*radius*.465)
     let title=node.title.length>9?node.title.slice(0,8)+'…':node.title
     let len=title.length<=4?2:3,fs=title.length<=4?r*.51:r*.421
     dots+=`<g transform="translate(${x},${y})" data-id="${idx}" role="button" tabindex="0" aria-label="${node.title}" class="node"><g><circle r="${r+2}" fill="#fff"/><circle r="${r}" fill="url(#blue)"/>${stacked(title,len,fs)}</g></g>`
     labels.push({x,y,r,idx,angle,node})
    }
   }
   // Keep all concepts on screen; fan out the longest branches only while rows still fit.
   const maxRows=Math.max(count,Math.floor(756/lh))
   let rows=count
   labels.forEach(l=>l.rows=1)
   for(let j=2;j<=8;j++)for(let l of labels)if(rows<maxRows&&l.node.items.length>=j){l.rows++;rows++}
   let k=0
   for(let l of labels){
    let {x,y,r,idx,angle,node}=l
    for(let j=0;j<l.rows;j++){
     let Y=((k+++.5)/rows-.5)*755
     let X=side*(Math.sqrt(Math.max(0,365**2-(Y*.86)**2))+16)
     let [sx,sy]=circlePoint(angle,radius+r)
     let available=Math.max(100,half-Math.abs(X)-22)
     let more=j==l.rows-1?node.items.length-l.rows:0
     let val=clean(node.items[j]),len=Math.max(3,Math.floor(available/font)-(more?3:0))
     let label=val.length>len?val.slice(0,len-1)+'…':val
     let align=side==1?'start':'end',offset=side*13
     let xmid=(sx+X)/2
     stems+=`<path class="stem" data-id="${idx}" d="M${sx} ${sy} C${xmid} ${sy} ${xmid} ${Y} ${X} ${Y}"/>`
     leaves+=`<g class="leaf" transform="translate(${X} ${Y})" data-id="${idx}" data-j="${j}" role="button" aria-label="${val}"><rect x="${side==1?-8:-available-18}" y="${-lh/2}" width="${available+26}" height="${lh}" fill="transparent"/><circle r="4" fill="#d96442"/><text x="${offset}" style="text-anchor:${align}" font-size="${font}">${label}${more?'<tspan fill="#bb442a" font-weight="600"> +'+more+'</tspan>':''}</text><path class="mask" d="M${offset} 0 h${side*Math.min(available,Math.max(4,label.length)*font)}"/></g>`
    }
   }
  }
  let title=chapter.title
  net.innerHTML=`<defs>${defs}</defs><circle r="299" class="orbit"/>${bands}${small?'':stems}${dots}${small?'':leaves}
  <g class="hub" role="button" tabindex="0" aria-label="章节导学"><circle r="108" fill="none" stroke="#e4ab91"/><circle r="100" fill="url(#red)"/>${stacked(title,title.length>12?6:5,title.length>12?21:25)}</g>`
  net.classList.toggle('reciting',recall)
  paint()
  emphasize(active)
 }
 function emphasize(i){
  net.classList.toggle('focusing',i>=0)
  net.querySelectorAll('.on').forEach(e=>e.classList.remove('on'))
  if(i>=0)net.querySelectorAll('[data-id="'+i+'"]').forEach(e=>e.classList.add('on'))
 }
 function paint(){
  const s=S*cam.z
  const inset=!panel.hidden&&!small&&active<0?panel.offsetWidth:0
  cam.x=Math.max(-W*.42-260*s,Math.min(W*.42+260*s,cam.x))
  cam.y=Math.max(-H*.43-240*s,Math.min(H*.43+240*s,cam.y))
  net.setAttribute('transform',`translate(${(W-inset)/2+cam.x} ${H/2+cam.y}) scale(${s})`)
  $('#scale').textContent=Math.round(100*cam.z)+'%'
 }
 function redraw(){
  tip.hidden=true
  if(!drawTask)drawTask=requestAnimationFrame(()=>{drawTask=0;paint()})
 }
 function zoom(f,x,y){
  const bounds=v.getBoundingClientRect(),old=cam.z
  let ox=(W-(!panel.hidden&&!small&&active<0?panel.offsetWidth:0))/2
  cam.z=Math.max(.52,Math.min(5,old*f))
  cam.x+=((x==null?0:x-bounds.left-ox)-cam.x)*(1-cam.z/old)
  cam.y+=((y==null?0:y-bounds.top-H/2)-cam.y)*(1-cam.z/old)
  redraw()
 }
 function reset(){cam={x:0,y:0,z:1};close();redraw()}
 $('#fit').onclick=$('#scale').onclick=reset;$('#less').onclick=()=>zoom(.8);$('#more').onclick=()=>zoom(1.25)
 v.addEventListener('wheel',e=>{
  e.preventDefault()
  let unit=e.deltaMode===1?16:e.deltaMode===2?H:1
  if(e.ctrlKey||e.metaKey){zoom(Math.exp(-e.deltaY*unit*.012),e.clientX,e.clientY)}
  else{cam.x-=e.deltaX*unit;cam.y-=e.deltaY*unit;redraw()}
 },{passive:false})
 let base=1
 v.addEventListener('gesturestart',e=>{e.preventDefault();base=cam.z})
 v.addEventListener('gesturechange',e=>{e.preventDefault();zoom(e.scale*base/cam.z,e.clientX,e.clientY)})
 const pointers=new Map()
 let dragged=false,down
 function span(){
  let [a,b]=pointers.values()
  return [Math.hypot(a.x-b.x,a.y-b.y),(a.x+b.x)/2,(a.y+b.y)/2]
 }
 v.onpointerdown=e=>{
  if(e.button!==0)return
  down=e;dragged=pointers.size>0;pointers.set(e.pointerId,e)
  e.target.setPointerCapture(e.pointerId)
 }
 v.onpointermove=e=>{
  let old=pointers.get(e.pointerId)
  if(!old){
   hover(e);if(!tip.hidden){tip.style.left=Math.min(W-tip.offsetWidth-10,Math.max(8,e.clientX+16))+'px';tip.style.top=Math.max(4,Math.min(H-tip.offsetHeight,e.clientY-v.getBoundingClientRect().top+20))+'px'}
   return
  }
  if(!dragged&&Math.hypot(e.x-down.x,e.y-down.y)<(e.pointerType==='touch'?9:4))return
  dragged=true
  let prev=pointers.size==2?span():null
  pointers.set(e.pointerId,e)
  if(prev){
   let [distance,x,y]=span()
   zoom(distance/Math.max(1,prev[0]),prev[1],prev[2]);cam.x+=x-prev[1];cam.y+=y-prev[2]
  }else{cam.x+=e.x-old.x;cam.y+=e.y-old.y}
  redraw()
 }
 v.onpointerup=v.onpointercancel=v.onlostpointercapture=e=>pointers.delete(e.pointerId)
 v.ondblclick=e=>{if(!e.target.closest('[role]'))reset()}
 function hover(e){
  if(pointers.size||e.pointerType=='touch')return
  const t=e.target.closest('[data-id]')
  if(!t){if(!tip.hidden||net.querySelector('.on')?.dataset.id!=active)emphasize(active);tip.hidden=true;return}
  let i=+t.dataset.id
  if(net.querySelector('.on')?.dataset.id!==String(i))emphasize(i)
  if(recall&&t.classList.contains('leaf')&&!t.classList.contains('revealed')){tip.hidden=true;return}
  tip.textContent=t.dataset.j!=null?nodes[i].items[t.dataset.j]:nodes[i].title+' · '+nodes[i].items.length+' 条'
  tip.hidden=false
 }
 v.onpointerleave=()=>{tip.hidden=true;emphasize(active)}
 let linesCleanup=()=>{}
 function connectBranch(){
  const holder=panel.querySelector('.mindBranch')
  const bubble=holder.querySelector('h2')
  const pathLayer=holder.querySelector('.twig')
  const ends=holder.querySelectorAll('.point')
  let frame
  function link(){
   frame=null
   if(!holder.isConnected||pathLayer.clientWidth===0)return
   const box=holder.getBoundingClientRect(),col=bubble.parentElement.getBoundingClientRect()
   const x=col.left-box.left+bubble.offsetLeft+bubble.offsetWidth,y=col.top-box.top+bubble.offsetTop+bubble.offsetHeight/2
   const paths=Array.from(ends,el=>{
    const point=el.getBoundingClientRect()
    let u=holder.clientWidth-el.offsetWidth,v=point.top-box.top+29
    const mid=x+(u-x)*.48
    return 'M'+x+' '+y+' C'+mid+' '+y+' '+mid+' '+v+' '+u+' '+v
   })
   pathLayer.firstChild.setAttribute('d',paths.join(' '))
  }
  function schedule(){if(frame==null)frame=requestAnimationFrame(link)}
  const watcher=new ResizeObserver(schedule)
  watcher.observe(holder)
  watcher.observe(bubble)
  panel.addEventListener('scroll',schedule,{passive:true})
  link()
  linesCleanup=()=>{
   panel.removeEventListener('scroll',schedule)
   watcher.disconnect()
   if(frame!=null)cancelAnimationFrame(frame)
  }
 }
 function close(){
  linesCleanup()
  v.inert=list.classList.contains('full')
  $('.dock').inert=list.inert=false
  const target=net.querySelector('.node[data-id="'+active+'"]')
  const expanded=panel.querySelector('.branchRoot h2')
  if(target&&expanded&&!small&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   const from=expanded.getBoundingClientRect(),to=target.getBoundingClientRect()
   const ghost=expanded.cloneNode(true)
   const style=getComputedStyle(expanded)
   ghost.style.cssText='position:fixed;pointer-events:none;z-index:9;margin:0;display:grid;place-items:center;text-align:center;color:white;background:'+style.background+';border-radius:'+style.borderRadius+';padding:'+style.padding+';font-size:'+style.fontSize+';width:'+from.width+'px;height:'+from.height+'px;top:'+from.top+'px;left:'+from.left+'px'
   document.body.append(ghost)
   const dx=to.left+to.width/2-from.left-from.width/2,dy=to.top+to.height/2-from.top-from.height/2
   const flight=ghost.animate([{transform:'none'},{transform:'translate('+dx+'px,'+dy+'px) scale('+to.width/from.width+')',opacity:.3,borderRadius:'50%'}],{duration:330,easing:'cubic-bezier(.32,0,.2,1)'})
   flight.finished.then(()=>ghost.remove(),()=>ghost.remove())
   v.animate([{opacity:.18},{opacity:1}],{duration:300})
   target.animate([{opacity:.4},{opacity:1}],{duration:400})
  }
  const trigger=small?$('.mobileList [data-open="'+active+'"]'):target
  if(!panel.hidden)(trigger||$('.openGuide')).focus({preventScroll:true})
  tip.hidden=true;panel.hidden=true;panel.classList.remove('expanded');active=-1;selected=-1;emphasize(-1);paint()}
 function popup(content){
  linesCleanup()
  tip.hidden=true;panel.hidden=false
  panel.classList.toggle('expanded',active>=0)
  v.inert=active>=0||list.classList.contains('full')
  $('.dock').inert=active>=0
  $('.mobileList').inert=active>=0
  panel.innerHTML='<button class="close" title="关闭">×</button>'+content
  panel.querySelector('.close').onclick=close
  panel.scrollTop=0;emphasize(active);paint()
  if(active<0)panel.querySelector('.close').focus({preventScroll:true})
 }
 function guide(){
  active=-1;selected=-1
  popup(`<small>教材导学</small><h2>${names[c]}</h2>
  <div class="row">${btn('阅读教材','go(1)')}${c?btn('课后思考 · '+chapters[c].qs.length,'go(2)'):btn('习题测验','go(3)')}</div>
  <h3>本章目录</h3><div class="list">${text[c].map(([tag,t],j)=>tag=='H2'&&t!='注释'?btn(t,'go(1,c,'+j+')'):'').join('')}</div>
  <h3>教学内容</h3>${groups[1].nodes.map(node=>'<button class="branch" data-open="'+nodes.indexOf(node)+'">'+node.title+'　'+node.items.length+'　›</button>').join('')}
  <p><a href="https://xuesizheng.hep.com.cn/hekg-portal/front/#/textbook" target="_blank">学思政 · 原站 ↗</a></p>`)
 }
 function openNode(i,j=-1){
  const origin=net.querySelector('.node[data-id="'+i+'"]').getBoundingClientRect()
  const entering=active<0
  active=i;selected=j
  let node=nodes[i],g=groups.find(g=>g.nodes.includes(node))
  let order=groups.slice(2).concat(groups.slice(0,2)).flatMap(g=>g.nodes),pos=order.indexOf(node)
  let terms=cuesFor(c)
  let drills=prompts[c].map((t,k)=>passages[c].some(r=>r[3]===i&&r[4]===k)?btn('抽认 · '+t,'go(5,c,'+k+')'):'').join('')
  let questions=(topicRefs[c]||[]).map((title,k)=>title===node.title?btn('课后思考 · '+chapters[c].qs[k],'go(2,c,'+k+')'):'').join('')
  popup(`<div class="branchHead"><button id="backOverview">← 返回全图</button><span>${short[c]}　/　${g.title}</span><small>${node.items.length} 条</small></div>
   <div class="mindBranch"><svg class="twig" aria-hidden="true"><path/></svg><div class="branchRoot"><h2 class="${node.title.length>12?'long':''}">${node.title}</h2>
   <div class="row siblings">${g.nodes.map(a=>'<button class="'+(a===node?'sel':'')+'" data-open="'+nodes.indexOf(a)+'">'+a.title+'</button>').join('')}</div>
   </div><div class="branchBody">
   ${node.items.map((t,k)=>{
    let p=related(c,t)
    return `<details class="point" ${!recall||j===k?'open':''}><summary>${num(k+1)}　${recall?'回忆后揭晓':'知识点'}</summary><div>${light(t,terms)}</div>${p>=0?btn('定位教材原文 ↗','go(1,c,'+p+')'):''}</details>`
   }).join('')}
   <div class="list related">${drills}${questions}</div><div class="row next">${btn('返回导学',"$('.openGuide').click()")}<button data-open="${nodes.indexOf(order[(pos+1)%order.length])}">下一知识点 →</button></div>
   ${c?btn('去做本章课后题 ↗','go(2)'):''}</div></div>`)
  panel.style.setProperty('--branch-font',(Number(localStorage.branchSize)||20)+'px')
  connectBranch()
  $('#backOverview').onclick=close
  $('#backOverview').focus({preventScroll:true})
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
   const bubble=panel.querySelector('h2'),b=bubble.getBoundingClientRect()
   const dx=origin.left+origin.width/2-b.left-b.width/2,dy=origin.top+origin.height/2-b.top-b.height/2
   if(entering&&!small)bubble.animate([{transform:`translate(${dx}px,${dy}px) scale(${Math.max(.15,origin.width/b.width)})`},{transform:'none'}],{duration:360,easing:'cubic-bezier(.2,.75,.2,1)'})
   panel.querySelector('.branchBody').animate([{opacity:0,transform:small?'translateY(6px)':'translateX(-22px)'},{opacity:1,transform:'none'}],{duration:240,delay:entering&&!small?110:0,fill:'backwards'})
  }
  if(recall){
   const points=[...panel.querySelectorAll('.point')]
   points.forEach((el,k)=>{
    const sync=()=>net.querySelector('.leaf[data-id="'+i+'"][data-j="'+k+'"]')?.classList.toggle('revealed',el.open)
    sync()
    el.ontoggle=()=>{if(el.isConnected)sync()}
   })
  }
  if(j>=0){
   let el=panel.querySelectorAll('.point')[j];el.classList.add('current')
   if(j>0)el.scrollIntoView({block:'center'})
  }
 }
 panel.onclick=$('.mobileList').onclick=e=>{let t=e.target.closest('[data-open]');if(t)openNode(+t.dataset.open)}
 $('.openGuide').onclick=guide
 $('#recall').onclick=()=>{
  net.querySelectorAll('.revealed').forEach(e=>e.classList.remove('revealed'));recall=!recall;$('#recall').setAttribute('aria-pressed',recall);net.classList.toggle('reciting',recall);hint()
  if(active>=0)openNode(active)
 }
 function activate(e){
  const t=e.target.closest('[role]')
  if(!t){close();return}
  if(t.classList.contains('hub'))guide()
  else if(t.dataset.group!=null)openNode(nodes.indexOf(groups[t.dataset.group].nodes[0]))
  else openNode(+t.dataset.id,Number(t.dataset.j??-1))
 }
 v.onclick=e=>{if(!dragged)activate(e)}
 v.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();activate(e)}}
 function keys(e){
  if(document.querySelector('dialog[open],header.searching'))return
  if(e.target.tagName=='INPUT')return
  if(e.metaKey||e.ctrlKey)return
  if(e.key=='Escape'){e.stopImmediatePropagation();if(!catalog.hidden)menu(false);else if(!panel.hidden)close();else if(list.classList.contains('full'))expandList(false);else reset()}
  if(e.code==='Space'&&recall&&active>=0&&e.target===document.body){
   e.preventDefault()
   const point=panel.querySelector('.point:not([open])')
   if(point){point.open=true;point.scrollIntoView({block:'nearest'})}
  }
  if(active>=0&&['+','=','-','0'].includes(e.key)){
   let size=Number(localStorage.branchSize)||20
   size=e.key==='0'?20:Math.max(16,Math.min(32,size+(e.key==='-'?-1:1)))
   panel.style.setProperty('--branch-font',size+'px');localStorage.branchSize=size
   return
  }
  if(e.key=='='||e.key=='+')zoom(1.2)
  if(e.key=='-')zoom(.83)
  if(e.key=='0')reset()
  if(e.key=='ArrowLeft'&&c>0)go(0,c-1)
  if(e.key=='ArrowRight'&&c<17)go(0,c+1)
 }
 document.addEventListener('keydown',keys,true)
 render()
 if(n===-2)guide()
 else if(n>=0)openNode(n,lastMap?.c===c&&lastMap.active===n?lastMap.selected:-1)
 const observer=new ResizeObserver(()=>{if(v.clientWidth!=W||v.clientHeight!=H)render()})
 observer.observe(v)
 releaseMap=()=>{linesCleanup();observer.disconnect();document.removeEventListener('keydown',keys,true);cancelAnimationFrame(drawTask);lastMap={c,active,selected};releaseMap=()=>{}}
}
