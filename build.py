import glob,zipfile,re,json
from xml.etree import ElementTree as ET
z=zipfile.ZipFile(glob.glob('assets/*.epub')[0])
out=[]
for i,f in enumerate(['part01']+['ch%02d'%j for j in range(1,18)]+['part19','part20']):
 s=z.read('OEBPS/text/'+f+'.xhtml').decode().split('<body>')[1].split('</body>')[0]
 root=ET.fromstring('<body xmlns:epub="epub">'+s+'</body>')
 qs=[''.join(l.itertext()) for d in root.findall('.//div') if d.findtext('h4')=='课后思考' for l in d.findall('.//li')]
 print(i,root[0].text, len(qs),'|'.join(x for x in qs))
 out.append(dict(html=s,qs=qs))
papers=json.load(open('papers.json'))
print(len(papers),len(set(papers)))
open('content.js','w').write('const chapters='+json.dumps(out,ensure_ascii=False)+';const paper='+json.dumps(papers[0],ensure_ascii=False))
