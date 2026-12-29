from zipfile import ZipFile
from collections import Counter
import re,sys
def classify(d):
 for sig,kind in [(b'SQLite format 3\0','SQLite'),(b'SQLite header 3\0','nonstandard'),(b'\xff\xd8\xff','JPEG'),(b'\x89PNG','PNG'),(b'GIF8','GIF'),(b'PK\x03\x04','ZIP'),(b'\x1f\x8b','GZip'),(b'RIFF','RIFF'),(b'%PDF','PDF'),(b'7z\xbc\xaf','7z')]:
  if d.startswith(sig):return kind
 for enc in ('utf-8-sig','gb18030','utf-16'):
  try:
   t=d.decode(enc)
   if t and sum(c.isprintable() or c in '\t\r\n' for c in t)/len(t)>.97:return 'text-candidate'
  except UnicodeError:pass
 return 'other'
def check(path):
 import struct
 with ZipFile(path) as z,open(path,'rb') as stream:
  c=Counter()
  for entry in z.infolist():
   if entry.compress_type != 0 or entry.flag_bits & 1:
    c['skipped']+=1
    continue
   with z.open(entry) as f:
    head=f.read(4096)
    c[classify(head)]+=1
    if entry.filename.startswith('db/') and entry.file_size >= 2097152:
     for offset in [1048576,entry.file_size//2,entry.file_size-65536]:
      stream.seek(entry.header_offset+26)
      n,e=struct.unpack('<HH',stream.read(4))
      stream.seek(n+e+offset,1)
      block=stream.read(65536)
      c['dbSamples']+=1
      c['sqlMarkers']+=int(any(marker in block for marker in [b'SQLite format 3\x00',b'CREATE TABLE ',b'CREATE INDEX ']))
      c['textMarkers']+=int(bool(re.search(rb'(?:[\xe4-\xe9][\x80-\xbf]{2}){10,}|(?:[\x20-\x7e]){40,}',block)))
  report=dict(c)
 print(report)
if __name__=='__main__':check(sys.argv[1])
