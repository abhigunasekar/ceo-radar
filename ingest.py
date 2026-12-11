import json,re,time,html,subprocess,hashlib,os
from datetime import datetime,timedelta
from zoneinfo import ZoneInfo
from pathlib import Path
from urllib.parse import urlparse,urljoin,quote_plus
from urllib.robotparser import RobotFileParser
from concurrent.futures import ThreadPoolExecutor
from threading import Lock
import xml.etree.ElementTree as ET
from seeds import SEEDS,PEOPLE
now=datetime.now(ZoneInfo('America/Chicago'))
day=str(now.date())
path=Path('public/data.json')
db=json.loads(path.read_text()) if path.exists() else {}
companies=db.get('companies',{})
jobs=db.get('jobs',{})
people=db.get('people',{})
health={}
locks={}
robots={}
agent='CEORadar'
def raw(url):
 return subprocess.check_output(['curl','--proto','=https','-s','--max-time','12','--max-filesize','45000000','--retry','1','-A',agent+' (+https://github.com/abhigunasekar/ceo-radar)','-w','\n%{http_code} %{redirect_url}',url]).decode(errors='replace').rsplit('\n',1)
def get(url,n=0):
 host=urlparse(url).netloc
 if n>4 or not re.fullmatch('[a-zA-Z0-9.-]+[.][a-zA-Z]{2,}',host) or 'linkedin.com' in host:raise ValueError('domain')
 with locks.setdefault(host,Lock()):
  if host not in robots:
   r=RobotFileParser()
   try:
    body,status=raw('https://'+host+'/robots.txt')
    if status.startswith('404') or (host=='api.ashbyhq.com' and status.startswith('401')):body=''
    elif status.startswith('30'):body=raw(status.split(' ',1)[1])[0]
    elif not status.startswith('200'):raise ValueError('robots '+status[:20])
    r.parse(body.splitlines())
   except subprocess.CalledProcessError as e:
    if e.returncode!=22 or not e.output.strip().startswith(b'404'):raise
    r.parse([])
   robots[host]=r
  r=robots[host]
  if not r.can_fetch(agent,url):raise ValueError('robots')
  time.sleep(max(1,r.crawl_delay(agent) or 0))
  body,status=raw(url)
  code,link=status.split(' ',1)
  if code=='200':return body
 if not link:raise ValueError(code)
 return get(link,n+1)
def attempt(key,fn):
 try:
  result=fn()
  health[key]='OK'
  return result
 except Exception as e:
  health[key]=str(e)[:100] if isinstance(e,ValueError) else type(e).__name__
  return None
def clean(s):return ' '.join(re.sub('<[^>]+>',' ',html.unescape(s or '')).split())
def seed():
 for row in SEEDS.splitlines():
  c,d,i,b,l,o,a=row.split('|')
  companies.setdefault(c,dict(first=day)).update(site='https://'+d if d else '',industry=i,business=b,location=l,ownership=o,board=a,source='https://'+d if d else '',status='Watchlist · metadata provisional')
 for row in PEOPLE.splitlines():
  name,c,title,l,h,y,career,focus,url,other=row.split('|')
  people.setdefault(name,dict(first=day)).update(company=c,title=title,location=l,hbs=bool(h),direct=int(y) if y else None,mck=True,career=career,focus=focus,source=url,other=other,status='Verified · employer biography')
def discover():
 data=json.loads(get('https://yc-oss.github.io/api/companies/hiring.json'))
 candidates=[x for x in data if re.search('roll.up|acqui[rs]|vertical software|industrial automation|data centers|ai.enabled services|private equity|holding company',x.get('one_liner') or '',re.I) and x.get('website','').startswith('https://')]
 for x in sorted(candidates,key=lambda x:hashlib.sha256((day+x['slug']).encode()).digest())[:4]:
  if any(urlparse(v['site']).netloc.removeprefix('www.')==urlparse(x['website']).netloc.removeprefix('www.') for v in companies.values()):continue
  companies.setdefault(x['name'],dict(site=x['website'],source=x['url'],industry=x.get('industry'),location=x.get('all_locations'),size=x.get('team_size'),stage=x.get('stage'),business=x['one_liner'],first=day,status='YC directory · reported'))
boards={'a':'https://api.ashbyhq.com/posting-api/job-board/{}?includeCompensation=true','l':'https://api.lever.co/v0/postings/{}?mode=json','g':'https://boards-api.greenhouse.io/v1/boards/{}/jobs?content=true','s':'https://api.smartrecruiters.com/v1/companies/{}/postings?limit=100'}
roles=['General Manager','Chief of Staff','Business Unit Leader','President','Portfolio Operations','Operating Associate','Leadership Development','Strategy & Operations','Business Operations','Corporate Development','AI Transformation','Entrepreneurship through Acquisition']
patterns=['general manager','chief of staff','business unit (?:head|lead)|head of business unit','^(?:deputy )?president','portfolio (?:operations|value creation)','operating associate','leadership development program|ceo.in.training|ceo acceleration','strategy.{1,8}operations|operations.{1,8}strategy|strategy & ops','business operations|bizops','corporate development','ai transformation','entrepreneur.in.residence|entrepreneurship through acquisition']
def classify(t):
 return next((r for p,r in zip(patterns,roles) if re.search(p,t,re.I)),None)
def parse(board):
 k,slug=board.split(':')
 url=boards[k].format(slug)
 payload=json.loads(get(url))
 rows=payload if k=='l' else payload['content' if k=='s' else 'jobs']
 found={}
 for x in rows:
  title=(x.get('title') or x.get('text') or x['name']).strip()
  role=classify(title)
  if not role or x.get('isListed') is False:continue
  link=x.get('applyUrl') or x.get('absolute_url') or ('https://jobs.smartrecruiters.com/'+slug+'/'+x['id'])
  if not link.startswith('https://'):continue
  loc=x.get('location') or x.get('categories',{}).get('location')
  desc=clean(x.get('descriptionPlain') or x.get('content'))
  pay=(x.get('compensation') or {}).get('compensationTierSummary') or clean(x.get('salaryRangeDescription'))
  if not pay:
   m=re.search(r'\$[\d,]+\s*(?:-|–|to)\s*\$[\d,]+',desc)
   pay=m[0] if m else ''
  date=x.get('publishedAt') or x.get('releasedDate') or x.get('first_published') or ''
  if x.get('createdAt'):date=datetime.fromtimestamp(x['createdAt']/1000,now.tzinfo).isoformat()
  evidence=[]
  for pattern in [r'P&L|profit and loss',r'(?:report\w* (?:directly )?to|work\w* (?:directly |closely )?with) (?:the |our )?(?:founder|CEO)',r'\d+\+? years? of (?:relevant |professional |work )?experience',r'capital allocation']:
   m=re.search(pattern,desc,re.I)
   evidence.append(desc[max(0,m.start()-45):m.end()+65] if m else '')
  found[board+'/'+str(x['id'])]=dict(title=title,role=role,source=link,location=loc.get('name') or loc.get('fullLocation') if isinstance(loc,dict) else loc,pay=pay,posted=date[:10],evidence=evidence,checked=day,active=True,status='Listed · employer feed')
 if not rows and any(j['active'] for a,j in jobs.items() if a.startswith(board+'/')):raise ValueError('Empty feed · retained')
 return found
def reconcile(c,b,found):
 if found is None:return
 for key,j in jobs.items():
  if key.startswith(b+'/') and key not in found and j['active']:j.update(active=False,closed=day)
 for key,j in found.items():jobs[key]=dict(j,company=c,first=jobs.get(key,{}).get('first',day))
def scan(c):
 v=companies[c]
 if not v.get('board') and v['site']:
  def careers():
   page=get(v['site'])
   links=re.findall(r'href=["\x27]([^"\x27]+)',page)
   target=next((urljoin(v['site'],u) for u in links if re.search('/careers|/jobs',u)),None)
   if target and target.startswith('https://'):
    v['careers']=target
    page+=get(target)
   m=re.search(r'(jobs.ashbyhq.com|jobs.lever.co|boards.greenhouse.io|job-boards.greenhouse.io)/([\w-]+)',page.replace('\\/','/'))
   if m and m[2].lower().startswith(re.sub('[^a-z]','',c.lower())[:4]):v['board']=({'jobs.ashbyhq.com':'a','jobs.lever.co':'l'}.get(m[1],'g')+':'+m[2])
  attempt(c+' careers',careers)
 if b:=v.get('board'):
  found=attempt(b,lambda:parse(b))
  return c,b,found
def run():
 seed()
 attempt('YC hiring',discover)
 with ThreadPoolExecutor(7) as pool:
  for result in pool.map(scan,list(companies)):
   if result:reconcile(*result)
 from signals import signals
 signals(db,companies,people,get,attempt,clean,day)
 for c,v in companies.items():
  history=v.setdefault('history',{})
  if health.get(v.get('board'))=='OK':history[day]=sum(j['active'] and j['company']==c for j in jobs.values())
  v['history']=dict(list(history.items())[-60:])
 print(health,len(jobs),flush=True)
 if not any(health.get(v.get('board'))=='OK' for v in companies.values()):raise RuntimeError('No job feeds')
 db.update(companies=companies,jobs=jobs,people=people,health=health,updated=now.isoformat())
 path.write_text(json.dumps(db,ensure_ascii=False,indent=1))
if __name__=='__main__':run()
