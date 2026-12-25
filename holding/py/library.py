"""کتاب، فایل و صفحه را به تکه‌های کوچک تبدیل می‌کند تا کارمند بخش مربوط را پیدا کند."""
import io,re,zipfile,json
import xml.etree.ElementTree as ET
LIMIT=4*1024*1024

def read(name,data):
    ext=name.lower().rsplit('.',1)[-1]
    if ext=='pdf':
        import pypdfium2
        doc=pypdfium2.PdfDocument(data)
        try:return '\n\n'.join(doc[i].get_textpage().get_text_range() for i in range(min(len(doc),800)))
        finally:doc.close()
    if ext=='docx':
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            info=z.getinfo('word/document.xml')
            if info.file_size>40_000_000:raise ValueError()
            raw=z.read(info)
        if b'<!ENTITY' in raw:raise ValueError()
        w='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
        return '\n'.join(''.join(t.text or '' for t in p.iter(w+'t')) for p in ET.fromstring(raw).iter(w+'p'))
    if ext in ('txt','md','csv','json','srt'):
        for enc in ('utf-8-sig','cp1256'):
            try:return data.decode(enc)
            except UnicodeDecodeError:pass
    raise ValueError()

def fix(s):
    s=s.replace('ي','ی').replace('ك','ک').replace('\x00','').replace('\r','')
    return re.sub(r'[ \t]+',' ',s)

def chunks(s,size=900):
    out=[];buf=''
    for part in re.split(r'(?<=[.!؟?\n])\s+',fix(s)):
        while len(part)>size:
            if buf:out.append(buf);buf=''
            out.append(part[:size]);part=part[size:]
        if len(buf)+len(part)>size:
            out.append(buf);buf=''
        buf+=part+' '
    if buf.strip():out.append(buf)
    return [c.strip() for c in out if len(c.strip())>15][:3000]
