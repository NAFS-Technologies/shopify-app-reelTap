"""Online SQLite backup. Run on an encrypted, access-restricted backup volume."""
import argparse, os, sqlite3, tempfile
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument("source",type=Path);p.add_argument("destination",type=Path)
args=p.parse_args()
source=args.source.resolve();dest=args.destination.resolve()
if not source.is_file() or source==dest or dest.exists():raise SystemExit("Use an existing source and a new destination.")
dest.parent.mkdir(mode=0o700,parents=True,exist_ok=True)
fd,tmp=tempfile.mkstemp(prefix=".reeltap-backup-",dir=dest.parent);os.close(fd)
try:
    with sqlite3.connect(source.as_uri()+"?mode=ro",uri=True) as live, sqlite3.connect(tmp) as backup:
        live.backup(backup)
        if backup.execute("PRAGMA integrity_check").fetchone()[0]!="ok":raise RuntimeError("Backup failed integrity check")
    os.chmod(tmp,0o600)
    os.link(tmp,dest)
    print("Backup completed and integrity verified.")
finally:
    os.unlink(tmp)
