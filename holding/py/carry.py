"""کپی دفتر برای گوشی. دفتر اصلی فقط خوانده می‌شود و کلید داخل فایل نیست."""
import contextlib,sqlite3
from pathlib import Path

def tidy(db):
    """خودکارها روی گوشی متوقف می‌آیند تا کار تکراری با کامپیوتر انجام نشود."""
    db.execute("UPDATE goals SET status='paused' WHERE status='active'");db.execute('UPDATE timers SET paused=1')
    for i,m in db.execute('SELECT id,make FROM goals').fetchall():
        db.execute('UPDATE goals SET make=? WHERE id=?',(','.join(k for k in (m or '').split(',') if k=='cover'),i))
    db.execute('DELETE FROM files');db.execute("UPDATE jobs SET status='cancelled' WHERE status IN ('queued','running','error')")
    db.execute("INSERT OR REPLACE INTO settings VALUES('talks','0')")

def carry(src,out):
    out=Path(out);part=out.with_suffix('.part');part.unlink(missing_ok=True)
    with contextlib.closing(sqlite3.connect('file:%s?mode=ro'%Path(src).as_posix(),uri=True)) as a,contextlib.closing(sqlite3.connect(part)) as b:
        a.backup(b);tidy(b);b.commit();b.execute('VACUUM')
    part.replace(out);return out

def desktop():
    """جای واقعی دسکتاپ، حتی اگر جابه‌جا شده باشد."""
    try:
        import winreg,os
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER,r'Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders') as k:
            p=Path(os.path.expandvars(winreg.QueryValueEx(k,'Desktop')[0]))
            if p.is_dir():return p
    except OSError:pass
    return Path.home()/'Desktop'
