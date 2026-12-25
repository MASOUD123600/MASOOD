import io,zipfile,re
from xml.sax.saxutils import escape

def document(title,body):
    stream=io.BytesIO()
    with zipfile.ZipFile(stream,'w',zipfile.ZIP_DEFLATED) as z:
        z.writestr('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
        z.writestr('_rels/.rels','<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
        parts=['<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>']
        for i,line in enumerate([title,*body.splitlines()]):
            value=escape(re.sub(r'[\x00-\x08\x0b-\x1f\ufffe\uffff]','',line))
            size=26 if i else 36
            parts.append(f'<w:p><w:pPr><w:bidi/><w:spacing w:after="140"/></w:pPr><w:r><w:rPr><w:rFonts w:cs="Tahoma"/><w:szCs w:val="{size}"/><w:rtl/></w:rPr><w:t xml:space="preserve">{value}</w:t></w:r></w:p>')
        z.writestr('word/document.xml',''.join(parts)+'</w:body></w:document>')
    return stream.getvalue()
