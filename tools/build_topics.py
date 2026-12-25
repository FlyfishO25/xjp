"""Build the reader highlights and review deck from verbatim EPUB passages."""
from pathlib import Path
import re,json,html
root=Path(__file__).resolve().parents[1]
chapters=json.loads((root/'content.js').read_text().split('=',1)[1].split(';const paper')[0])
atlas=json.loads((root/'atlas.js').read_text().split('=',1)[1])
def plain(s):return html.unescape(re.sub('<[^>]+>','',s))
def cut(s,a,b):return s[s.index(a):s.index(b,s.index(a))+len(b)]
def chunk(t):
 # Paragraph-level prompts use a complete statement; retain follow-up when the opening is just a label.
 pieces=t.split('。')
 first=pieces[0]
 if len(first)<17 and len(pieces)>1 and pieces[1]:
  first+='。'+pieces[1]
 return first
def select(i,p,t,m,kind):
 parts=t.split('。')
 s=parts[m]
 if kind.startswith('list'):return s.split('；'),int(kind[4:])
 if kind.startswith('colon'):return s.split('：',1)[1].split('；'),int(kind[5:])
 if kind=='themes':return cut(t,'新时代坚持和发展','长期执政的马克思主义政党等').rstrip('等').split('，'),3
 if kind=='ten':return s.split('就是',1)[1].split('；'),10
 if kind=='fourteen':return re.split('，(?=坚持)',s.split('就是',1)[1]),14
 if kind=='thirteen':return [s.split('就是在')[1].split('等方面')[0]],1
 if kind=='establish':return [cut(t,'党确立','指导地位')],1
 if kind=='history':return ['是近代以来中国社会发展的必然选择，是历史和人民的选择'],1
 if kind=='era':return re.split('，(?=是[^，]*|是在)',s.split('，',1)[1]),5
 if kind=='conflict':return [s.split('转化为')[1]],1
 if kind=='unchanged':return [parts[1].split('也要看到')[1]],1
 if kind=='progress':return [x.split('，')[0] for x in s.split('：')[1].split('；')],13
 if kind=='target':return [cut(t,'必须紧紧','不放松')],1
 if kind=='steps':return s.split('：')[1].split('；'),2
 if kind=='six':return s.split('就是')[1].split('、'),6
 if kind=='general':return [s.split('：')[1]],1
 if kind=='essential':return s.split('：')[1].split('，'),9
 if kind=='lead':return [x.split('，')[0].lstrip('”①') for x in s.split('；')],4
 if kind=='principle':
  action=next(x for x in parts if x.startswith('推进中国式现代化，')).split('，',1)[1]
  return [s,action],2
 if kind=='relation':return [s+'。'+parts[1]],1
 if kind=='goal':return ['，'.join(x.split('，')[:2]) for x in parts[2:4]],2
 if kind=='open':return [s.split('但是')[1]],1
 if kind=='concept':return re.findall('[^，。]*发展注重的是[^，。]+',t),5
 if kind=='economy':return [cut(t,'公有制为主体','社会主义市场经济体制')],1
 if kind=='mountain':return [cut(t,'不能割断历史','飞来峰”')],1
 if kind=='explain':return [s+'。'+parts[1]],1
 if kind=='spirit':return [cut(t,'坚持真理','伟大建党精神')],1
 if kind=='security':return [x.split('，')[0] for x in s.split('；')],5
 if kind=='example':return [s,parts[{50:2,51:4,52:3}[p]]],2
 if kind=='two':return [next(x for x in parts if '前提和基础' in x)],1
 if kind=='initiative':return [next(x for x in parts if '倡议，倡导' in x)],1
 if kind=='short':return [s[:6]],1
 if (i,p)==(17,31):return [s],1
 if kind=='extra':return [parts[m]+'。'+parts[m+1]],1
 if kind=='full':return [t],1
 if kind=='exact':return [s],1
 return [chunk(t)],1
data=[];labels=[]
for row in (root/'tools/topics.txt').read_text().splitlines():
 if row.startswith('#') or not row:continue
 if row.startswith('@'):
  i=int(row[1:]);assert len(data)==i
  data.append([]);labels.append([])
  raw=chapters[i]['html']
  ps=[plain(x) for x in re.findall('<p(?: [^>]*)?>(.*?)</p>',raw,re.S)]
  continue
 link,prompt,*refs=row.split()
 node,_,q=link.partition('.');node=int(node);q=int(q or 0)-1
 if node>=0: assert node<len([n for g in atlas[i]['groups'] for n in g['nodes']])
 topic=len(labels[i]);labels[i].append(prompt)
 for ref in refs:
  spec,_,kind=ref.partition(':')
  pr,dot,sr=spec.partition('.')
  def nums(s):
   vals=list(map(int,s.split('-')))
   return range(vals[0],vals[-1]+1)
  for p in nums(pr):
   if kind=='advantages':
    li=re.findall('<li>(.*?)</li>',raw.split(ps[p]+'</p>',1)[1].split('</ol>')[0])
    assert len(li)==13
    for j,s in enumerate(li):data[i].append([-1-j,plain(s),q,node,topic])
    continue
   for m in nums(sr or '0'):
    t=ps[p]
    try:
     selections,count=select(i,p,t,m,kind or ('exact' if dot else ''))
     assert len(selections)==count,(len(selections),count)
     for x in selections:
      x=x.strip('。；，①②③④⑤⑥ ').lstrip('”①②③')
      for prefix in ['习近平指出：“','习近平指出，“']:
       x=x.replace(prefix,'') if x.startswith(prefix) else x
      assert x and x in t,x
      # A single multi-part question can span several graph branches.
      branch={(1,13):13,(9,45):15,(10,4):9,(10,5):10,(10,6):11,(11,0):7,(11,19):9,(12,25):15,(16,11):11,(16,38):19}.get((i,p),node)
      data[i].append([p,x,q,branch,topic])
    except Exception as e: print('ERROR',i,ref,p,e,t[:35]);raise
sections=0
# Each entry is a numbered answer. Pair the label with its explanation in
# both the web cards and Anki, keeping the original offsets for the reader.
grouping={
 (0,6):list(range(6))*2,
 (2,4):[0,0,1,1,2,2,3,3,4,4],
 (2,8):[0,0,1,1,2,2,3,3,4,4],
 (2,9):[0,1,2,3,4,5,5],
 (11,3):[0,1,2,2,3],
 (12,9):[0,0,1,1,2,2]
}
for (ch,topic),keys in grouping.items():
 rows=[r for r in data[ch] if r[4]==topic]
 assert len(rows)==len(keys)
 for row,key in zip(rows,keys): row.append(key)
for i,ch in enumerate(data):
 assert set(range(len(chapters[i]['qs'])))<=set(r[2] for r in ch)
 anchors={r[0] for r in ch}
 raw=chapters[i]['html']
 for h in re.finditer('<h3[^>]*>(.*?)</h3>(.*?)(?=<h[23]|$)',raw,re.S):
  sections+=1
  p=len(re.findall('<p(?: [^>]*)?>',raw[:h.start()]))
  length=len(re.findall('<p(?: [^>]*)?>',h[2]))
  assert anchors.intersection(range(p,p+length)),(i,h[1])
 if i<len(atlas):
  groups=atlas[i]['groups']
  split=sum(len(g['nodes']) for g in groups[:2])
  assert set(range(split,sum(len(g['nodes']) for g in groups)))<={r[3] for r in ch},i
assert sections==175
assert len([t for p,t,*_ in data[2] if 48<=p<=52 and t.startswith('坚持')])==5
print('sections',sections)
print('total',sum(map(len,data)),sum(map(len,labels)))
(root/'passages.js').write_text('// Generated by tools/build_topics.py. Negative anchors refer to the chapter 5 list.\nconst passages='+json.dumps(data,ensure_ascii=False,indent=1)+';\nconst prompts='+json.dumps(labels,ensure_ascii=False,indent=1)+';\n')
