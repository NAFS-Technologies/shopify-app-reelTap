# Operations and recovery

Run the existing scheduler every 15 minutes in the managed runtime. Monitor its exit status and healthz. Content health displays the last sync, campaign and maintenance result. Configure your host's alerts for failed scheduled jobs or unhealthy runtime. No external notification channel is provisioned.

Customer file cleanup: rejection does not imply deletion. Only merchant-confirmed, exclusively app-uploaded rejected/abandoned files are queued, with 24-hour cancellation period. Scheduler checks the native library before fileDelete. It cannot know all external file references: merchant confirmation is mandatory. Uncertain uploads and failed cleanup remain for manual review. Review unresolved Shopify Files entries. No blanket media deletion.

Backups: run python3 scripts/backup-sqlite.py /data/reeltap.sqlite /encrypted-backups/reeltap-YYYYMMDD.sqlite from a trusted host on an encrypted restricted volume. Retain keys separately, rotate backups per retention policy. Test restore on a disposable environment: stop writers, preserve the current database, verify integrity, restore with restrictive permissions, run migrations, start and verify health. Do not restore an old backup over a live database; reconcile privacy deletions and revoked credentials before reconnecting. No production backup has been taken.
