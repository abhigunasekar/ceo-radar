"""Read employer-authored structured profiles, with strict evidence for transitions."""
import json
import re
from urllib.parse import urljoin, urlparse

def profiles(page, url, company, day, clean):
    for block in re.findall(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', page, re.S | re.I):
        try:
            data = json.loads(block)
        except ValueError:
            continue
        stack = data if isinstance(data, list) else [data]
        while stack:
            item = stack.pop()
            if not isinstance(item, dict):
                continue
            for key in ['@graph', 'founder', 'employee', 'mainEntity', 'member']:
                value = item.get(key)
                stack.extend(value if isinstance(value, list) else [value])
            if item.get('@type') != 'Person':
                continue
            name = item.get('name')
            title = item.get('jobTitle')
            if not isinstance(name, str) or not isinstance(title, str) or ' ' not in name:
                continue
            if not re.search('CEO|chief|founder|president|director|general manager|partner|head of', title, re.I):
                continue
            bio = clean(str(item.get('description') or ''))
            social = item.get('sameAs', [])
            if isinstance(social, str):
                social = [social]
            linkedin = next((s for s in social or [] if isinstance(s,str) and re.fullmatch(r'https://(?:www\.)?linkedin\.com/in/[\w-]+/?',s)), '')
            mck = bool(re.search(r'(worked at|consultant at|partner at|joined .{1,35} from) McKinsey', bio, re.I))
            degree = re.search(r'MBA from Harvard Business School(?: in (\d{4}))?',bio,re.I)
            move = re.search(r'joined '+re.escape(company)+r' in (20\d\d) from McKinsey', bio, re.I)
            yield name, dict(title=title,company=company,source=url,first=day,linkedin=linkedin,
                mck=mck,hbs=bool(degree),year=degree[1] if degree else None,
                possibleExit=move[1] if move else None,focus=title,
                status='Extracted · review biography')

def inspect_site(page, site, company, day, clean, get):
    found = dict(profiles(page,site,company,day,clean))
    for href in re.findall(r'href="([^"]+)"',page):
        link = urljoin(site,href)
        if urlparse(site).netloc != urlparse(link).netloc or not re.search('/(team|leadership|about-us|about)/?$',link):
            continue
        found.update(profiles(get(link),link,company,day,clean))
        break
    return found
