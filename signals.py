import re,html,hashlib,json
from urllib.parse import quote_plus,urljoin
from xml.etree import ElementTree as ET
queries=['"former McKinsey" joins','"McKinsey alumnus" appointed']+['McKinsey "'+t+'"' for t in ['chief operating officer','general manager','chief of staff','operating partner','CEO']]+['"Harvard Business School" McKinsey CEO','"Harvard Business School" "operating partner"','"Harvard MBA" "general manager"','"HBS alumnus" founder']
def signals(db,companies,people,get,attempt,clean,day):
 leads=db.setdefault('leads',{})
 def news():
  q=queries[int(day.replace('-',''))%len(queries)]
  rss=get('https://news.google.com/rss/search?q='+quote_plus(q+' when:30d')+'&hl=en-US&gl=US&ceid=US:en')
  for item in ET.fromstring(rss).iter('item'):
   title=item.findtext('title')
   if item.findtext('link','').startswith('https://'):leads[title]=item.findtext('link')
 def gdelt():
  data=json.loads(get('https://api.gdeltproject.org/api/v2/doc/doc?query=%22former%20McKinsey%22%20(joins%20OR%20appointed)&mode=artlist&format=json&maxrecords=20'))
  for a in data.get('articles',[]):
   if a['url'].startswith('https://'):leads[a['title']]=a['url']
 attempt('Google News',news)
 attempt('GDELT',gdelt)
 def stories(base,match):
  if 'sec.gov' in base:
   xml=ET.fromstring(get(base))
   for item in xml.findall('{*}entry'):
    if '5.02' in item.findtext('{*}summary',''):
     url=item.find('{*}link').get('href','')
     if url.startswith('https://'):leads[item.findtext('{*}title')]=url
   return
  for url,text in re.findall(r'<a[^>]+href="([^"]+)"[^>]*>(.*?)</a>',get(base),re.S):
   title=clean(text)
   if match in url and 18<len(title)<200 and urljoin(base,url).startswith('https://'):leads[title]=urljoin(base,url)
 for base,match in [('https://www.alumni.hbs.edu/','stories'),('https://www.mckinsey.com/alumni/news-and-events/global-news','alumni-news/'),('https://www.sec.gov/cgi-bin/browse-edgar?action=getcurrent&type=8-K&output=atom','/Archives/')]:
  attempt(base,lambda:stories(base,match))
 db['leads']=dict(list(leads.items())[-80:])
 def team(c,base,prefix):
  page=get(base)
  urls=set(urljoin(base,x) for x in re.findall('href="([^"]+)"',page) if urljoin(base,x).startswith(prefix) and re.fullmatch('[a-z]+-[a-z-]+',x.rstrip('/').split('/')[-1]))
  if not urls:raise ValueError('No biography links')
  def bio(url):
   raw=get(url)
   name=clean(re.search('<h1[^>]*>(.*?)</h1>',raw,re.S|re.I)[1])
   if name in people or name.split()[0].lower() not in url:return
   body=' '.join(clean(p) for p in re.findall(r'<p\b[^>]*>(.*?)</p>',raw,re.S) if name.split()[-1] in p or name.split()[0] in p)
   hbs=bool(re.search(r'M\.?B\.?A\.? (?:degree )?from (?:the )?Harvard Business School',body,re.I))
   mck=bool(re.search(r'(?:at|for|with|from) McKinsey',body))
   title=re.search('(?:is (?:a |an |the )?)(Managing Director|Principal|Partner|Director|Operating Partner|Vice President|Associate)\\b',body)
   if not title or not (hbs or mck) or c=='KKR Capstone' and 'Capstone' not in body:return
   link=re.search(r'href="(https://(?:www\.)?linkedin\.com/in/[^"?]+)"',raw)
   people[name]=dict(first=day,company=c,source=url,title=title[1],hbs=hbs,mck=mck,focus=companies[c]['business'],career=('McKinsey → ' if mck else '')+c,status='Extracted · review biography',linkedin=link[1] if link and name.lower().split()[-1] in link[1].lower() else '')
  for url in sorted(urls,key=lambda u:hashlib.md5((day+u).encode()).digest())[:6]:attempt(url,lambda:bio(url))
 for c,url in [('Advent International','https://www.adventinternational.com/our-team/'),('KKR Capstone','https://www.kkr.com/about/our-people/'),('General Atlantic','https://www.generalatlantic.com/our-team/')]:
  attempt(c+' team',lambda:team(c,url,url.replace('generalatlantic.com/our-team/','generalatlantic.com/people/')))
