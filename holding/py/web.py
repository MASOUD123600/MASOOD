"""خواندن وب برای کارمندها. فقط خواندن؛ چیزی ارسال یا منتشر نمی‌شود."""
import html,ipaddress,json,re,socket,urllib.parse,urllib.request
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor

AGENT={'User-Agent':'Mozilla/5.0 (Windows NT 10.0; Win64; x64)','Accept-Language':'fa,en;q=0.8'}
q=urllib.parse.quote

def public(url):
    """نشانی‌های داخلی شبکه و خود کامپیوتر خوانده نمی‌شود."""
    u=urllib.parse.urlsplit(url)
    if u.scheme not in ('http','https') or not u.hostname or u.username or u.port not in (None,80,443):
        return False
    try:
        return all(ipaddress.ip_address(a[4][0]).is_global for a in socket.getaddrinfo(u.hostname,None))
    except (OSError,ValueError):
        return False

class Guard(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,new):
        if not public(new):
            raise urllib.error.URLError('blocked')
        return super().redirect_request(req,fp,code,msg,headers,new)

opener=urllib.request.build_opener(Guard)

def fetch(url,size=1_500_000):
    url=q(url,safe=":/?#[]@!$&'()*+,;=%")
    if not public(url):
        raise ValueError('blocked')
    with opener.open(urllib.request.Request(url,headers=AGENT),timeout=12) as r:
        return r.read(size),r.headers.get_content_type(),r.headers.get_content_charset() or 'utf8'

def strip(s):
    s=re.sub(r'(?is)<(script|style|nav|footer|header|svg|noscript)\b.*?</\1>',' ',s)
    s=re.sub(r'(?i)<(br|/p|/h\d|/li|/div|/tr)[^>]*>','\n',s)
    s=html.unescape(re.sub(r'<[^>]+>',' ',s))
    return re.sub(r'\s*\n\s*','\n',re.sub(r'[ \t\r\xa0]+',' ',s)).strip()

def items(data,n):
    if b'<!ENTITY' in data:
        return []
    out=[]
    for i in ET.fromstring(data).iter('item'):
        g=lambda t:strip(i.findtext(t) or '')
        out.append((g('title')[:150],g('description')[:230],g('link'),g('pubDate')[:16]))
        if len(out)==n:break
    return out

def search(query):
    """پشتیبان جستجوی اصلی: خلاصهٔ ویکی‌پدیا."""
    lang='fa' if re.search('[آ-ی]',query) else 'en'
    raw=json.loads(fetch('https://%s.wikipedia.org/w/api.php?action=query&generator=search&gsrlimit=2&prop=extracts&exintro=1&explaintext=1&exchars=600&format=json&gsrsearch='%lang+q(query))[0])
    # صفحه‌ای که هیچ کلمهٔ اصلی عبارت را ندارد بی‌ربط است و متن کارمند را خراب می‌کند
    flat=lambda s:re.sub(r'[\u200c\s]+',' ',s.replace('ي','ی').replace('ك','ک')).lower()
    words=[w for w in re.findall(r'\w+',flat(query)) if len(w)>2]
    pages=[(p['title'],flat(p.get('extract',''))) for p in raw.get('query',{}).get('pages',{}).values()]
    near=lambda s:sum(w in s for w in words)*2>=len(words)
    return ['- %s (ویکی‌پدیا): %s'%(t,s) for t,s in pages if words and near(flat(t)+' '+s)]

def news(query):
    fa=bool(re.search('[آ-ی]',query))
    tail='&hl=fa&gl=IR&ceid=IR:fa' if fa else '&hl=en-US&gl=US&ceid=US:en'
    return ['- %s [%s]'%(t,p) for t,_,_,p in items(fetch('https://news.google.com/rss/search?q='+q(query)+tail)[0],4)]

def suggest(query):
    raw,_,charset=fetch('https://suggestqueries.google.com/complete/search?client=firefox&ds=yt&q='+q(query))
    found=json.loads(raw.decode(charset,'replace'))[1][:9]
    return ['- '+query+': '+'، '.join(found)] if found else []

def trends(geo='US'):
    return ['- '+'، '.join(t for t,*_ in items(fetch('https://trends.google.com/trending/rss?geo='+geo)[0],14))]

def gather(want):
    """درخواست‌ها را هم‌زمان می‌خواند. هر منبعی که جواب نداد کنار گذاشته می‌شود."""
    jobs=[]
    clean=lambda k,n:[s.strip()[:90] for s in want.get(k,[]) if isinstance(s,str) and s.strip()][:n] if isinstance(want.get(k),list) else []
    jobs+=[('دانشنامه: '+s,search,s) for s in clean('search',2)]
    jobs+=[('خبر: '+s,news,s) for s in clean('news',1)]
    jobs+=[('عبارت‌هایی که مردم در یوتیوب تایپ می‌کنند',suggest,s) for s in clean('youtube',3)]
    if want.get('trends') is True:
        jobs.append(('جستجوهای داغ امروز آمریکا',trends,'US'))
    def run(j):
        try:return j[0],j[1](j[2])
        except Exception:return j[0],[]
    if not jobs:
        return '',0
    with ThreadPoolExecutor(4) as pool:
        done=[r for r in pool.map(run,jobs) if r[1]]
    text='\n'.join(name+'\n'+'\n'.join(lines) for name,lines in done)
    return text[:3000],len(done)

def page(url):
    data,mime,charset=fetch(url)
    if mime not in ('text/html','text/plain','application/xhtml+xml'):
        raise ValueError('type')
    s=data.decode(charset,'replace')
    if re.search(r'^https?://(www\.|m\.)?(youtube\.com|youtu\.be)/',url):
        return youtube(s)
    title=re.search(r'(?is)<title[^>]*>(.*?)</title>',s)
    return strip(title[1])[:100] if title else url[:100],strip(s)

def youtube(s):
    title=re.search(r'<meta name="title" content="([^"]*)"',s)
    about=re.search(r'"shortDescription":"((?:[^"\\]|\\.)*)"',s)
    track=re.search(r'"captionTracks":\[\{"baseUrl":"((?:[^"\\]|\\.)*)"',s)
    words=''
    if track:
        try:words=strip(re.sub(r'</text>','\n',fetch(json.loads('"'+track[1]+'"'))[0].decode('utf8','replace')))
        except Exception:pass
    title=html.unescape(title[1]) if title else 'ویدیوی یوتیوب'
    about=json.loads('"'+about[1]+'"') if about else ''
    if not words and len(about)<80:
        raise ValueError('empty')
    return title[:100],'عنوان ویدیو: '+title+'\nتوضیحات: '+about+('\nمتن گفتار ویدیو:\n'+words if words else '\n(متن گفتار این ویدیو در دسترس نبود.)')
