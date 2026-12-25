"""Run after build_topics.py, with genanki installed. No personal information is packaged."""
import json,html,genanki,sqlite3,zipfile,tempfile
from pathlib import Path
root=Path(__file__).resolve().parents[1]
text=(root/'passages.js').read_text()
rows,topics=[json.loads(part.strip().rstrip(';')) for part in text.split('const passages=')[1].split('const prompts=')]
names=[r['name'] for r in json.loads((root/'book.js').read_text().split('=',1)[1])]+['结语']
model=genanki.Model(1784291001,'习概论 · 研读室',fields=[{'name':x} for x in ['Chapter','Question','Points']],templates=[dict(name='主动回忆',qfmt='<small>{{Chapter}}</small><h3>{{Question}}</h3>',afmt='{{FrontSide}}<hr id="answer">{{Points}}')],css='.card{font:20px/1.8 "Songti SC",serif;max-width:730px;margin:4% auto;text-align:left;padding:12px}small{color:#c35139}li{margin:.6em 0}hr{opacity:.22}')
decks=[]
for i,group in enumerate(topics):
 deck=genanki.Deck(1784292000+i,'习概论研读室::%02d '%i+names[i])
 for j,q in enumerate(group):
  ans=[]
  for p,s,questionIndex,node,topic,*group in rows[i]:
   if topic!=j:continue
   if group and group[0]<len(ans):
    ans[group[0]]+='。'+html.escape(s)
   else:ans.append(html.escape(s))
  assert ans
  fields=[names[i],q,'<ol>'+''.join('<li>'+s+'</li>' for s in ans)+'</ol>']
  deck.add_note(genanki.Note(model=model,fields=fields,guid=genanki.guid_for('xjp-study',i,q),tags=['章节_%02d'%i]))
 decks.append(deck)
dest=root/'习概论复习.apkg'
genanki.Package(decks).write_to_file(str(dest))
with tempfile.TemporaryDirectory() as t, zipfile.ZipFile(dest) as z:
 db=sqlite3.connect(z.extract('collection.anki2',t))
 assert db.execute('pragma integrity_check').fetchone()[0]=='ok'
 assert db.execute('select count(*) from cards').fetchone()[0]==sum(map(len,topics))
 print(db.execute('select count(distinct did),count(*) from cards').fetchone())
 db.close()
