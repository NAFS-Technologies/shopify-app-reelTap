"""Apply every committed SQLite migration to a disposable in-memory database."""
from pathlib import Path
import sqlite3

root = Path(__file__).resolve().parents[1]
files = sorted((root / "prisma" / "migrations").glob("*/migration.sql"))
assert files, "No migrations"
with sqlite3.connect(":memory:") as db:
    for path in files:
        db.executescript(path.read_text())
        print("PASS", path.parent.name)
    assert db.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
    tables = {row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    assert {"Session", "ReelUpload", "ReelSyncState", "ReelEvent", "ReelPixel", "ReelSale", "ReelOrder", "ReelOAuthState", "ReelTikTok", "ReelPrivacyRequest", "ReelCampaign", "ReelIntake", "ReelSubmission", "ReelUsage", "ReelCreator", "ReelExperiment", "ReelOperation", "ReelWeeklyReport", "ReelCommissionSnapshot", "ReelOnboarding"} <= tables
    cols = {row[1] for row in db.execute("PRAGMA table_info(ReelOrder)")}
    assert {"redacted", "sourceUpdatedAt"} <= cols
    assert "productId" in {row[1] for row in db.execute("PRAGMA table_info(ReelSale)")}
    assert {"healthCursor","indexCursor","indexUntil","indexWatermark","indexLease"} <= {row[1] for row in db.execute("PRAGMA table_info(ReelSyncState)")}
    assert {"allowUploads","uploadCount"} <= {row[1] for row in db.execute("PRAGMA table_info(ReelIntake)")}
    assert {"intakeId","uploadTicket","fileId","cleanupAt"} <= {row[1] for row in db.execute("PRAGMA table_info(ReelSubmission)")}
    assert "kind" in {row[1] for row in db.execute("PRAGMA table_info(ReelUpload)")}
    agreement = db.execute("PRAGMA table_info(ReelDataAgreement)").fetchall()
    assert {row[1] for row in agreement} == {"shop", "version", "staffId", "acceptedAt"}
    assert [row[1] for row in agreement if row[5]] == ["shop", "version"]
    print("PASS integrity_check and required tables/columns")
