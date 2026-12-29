"""Single-process FIFO for the authorized Out of Office album. No biometric data on disk."""
import logging
import sqlite3
import threading
import time
from uuid import uuid4

from album import active, active_album_scope, active_consent, connect, paths, search_guard
from vision import DETAIL_EDGE, InvalidImage, decode_file

OFFICE = "out-of-office"
MAX_PENDING = 4
MAX_SECONDS = 15 * 60
RETRY_EDGE = 1920


def recover_searches():
    # A new worker cannot recover vectors from the previous process.
    with connect() as db:
        db.execute("""UPDATE album_search SET state='failed', unread=1, updated=?
                      WHERE state IN ('queued','processing')""", (int(time.time()),))


def status(db, actor, seen=None):
    if seen:
        db.execute("UPDATE album_search SET unread=0 WHERE event=? AND actor=? AND ticket=? AND unread=1",
                   (OFFICE, actor, seen))
    if not active_consent(db, OFFICE, actor):
        return {"state": "idle"}
    row = db.execute("""SELECT ticket,state,processed,total,found,added,unread,updated,issue
                        FROM album_search WHERE event=? AND actor=?""", (OFFICE, actor)).fetchone()
    return {**dict(row), "unread": bool(row["unread"])} if row else {"state": "idle"}


def rejected_selfie(db, actor, reason):
    # The browser may have left before receiving the validation response.
    issue = reason if reason in {"no_face", "multiple_faces"} else "invalid_image"
    db.execute("BEGIN IMMEDIATE")
    if active_consent(db, OFFICE, actor):
        db.execute("""INSERT OR REPLACE INTO album_search(event,actor,ticket,state,unread,updated,issue)
                      VALUES (?,?,?,'failed',1,?,?)""", (OFFICE, actor, uuid4().hex, int(time.time()), issue))


class Searches:
    def __init__(self, score, threshold):
        self.score = score
        self.threshold = threshold
        self.lock = threading.Lock()
        self.pending = {}
        self.running = False

    def cancel(self, actor):
        with self.lock:
            if actor in self.pending:
                with connect() as db:
                    if status(db, actor)["state"] == "idle":
                        self.pending.pop(actor)[2].fill(0)

    def submit(self, db, actor, member, query):
        # Called after validating a single face. Transfer ownership only on enqueue.
        with self.lock:
            db.execute("BEGIN IMMEDIATE")
            current = status(db, actor)
            if current["state"] in ("queued", "processing"):
                return current
            if actor in self.pending:
                self.pending.pop(actor)[2].fill(0)
            if len(self.pending) >= MAX_PENDING:
                raise BlockingIOError()
            if not active_consent(db, OFFICE, actor) or not active_album_scope(db, OFFICE):
                return {"state": "idle"}
            ticket = uuid4().hex
            db.execute("""INSERT OR REPLACE INTO album_search(event,actor,ticket,state,updated)
                          VALUES (?,?,?,'queued',?)""", (OFFICE, actor, ticket, int(time.time())))
            receipt = status(db, actor)
            db.commit()
            if not self.running:
                try:
                    threading.Thread(target=self.drain, daemon=True, name="office-search").start()
                except RuntimeError:
                    db.execute("UPDATE album_search SET state='failed',unread=1 WHERE ticket=?", (ticket,))
                    db.commit()
                    raise BlockingIOError() from None
                self.running = True
            self.pending[actor] = (ticket, member, query.copy(), time.monotonic())
            return receipt

    def drain(self):
        while True:
            with self.lock:
                if not self.pending:
                    self.running = False
                    return
                actor = next(iter(self.pending))
                ticket, member, query, started = self.pending.pop(actor)
            try:
                with search_guard(), connect() as db:
                    self.scan(db, actor, member, ticket, query, started)
            except Exception as error:
                # Do not include actor, paths, media or feature data in logs.
                logging.warning("Album search stopped (%s)", type(error).__name__)
                try:
                    with connect() as db:
                        db.execute("""UPDATE album_search SET state='failed', unread=1, updated=?
                                      WHERE ticket=?""", (int(time.time()), ticket))
                except sqlite3.Error:
                    logging.error("Album search status unavailable")
            finally:
                query.fill(0)

    def scan(self, db, actor, member, ticket, query, started):
        def permitted():
            if time.monotonic() - started >= MAX_SECONDS:
                raise TimeoutError()
            return (active(db, OFFICE) and active_consent(db, OFFICE, actor)
                    and active_album_scope(db, OFFICE)
                    and db.execute("SELECT 1 FROM album_search WHERE ticket=?", (ticket,)).fetchone())

        if not permitted():
            raise PermissionError()
        photos = db.execute("""
            SELECT f.photo FROM album_face_photo f JOIN photo p ON p.id=f.photo AND p.event=f.event
            WHERE f.event=? AND p.state='ready' ORDER BY p.rowid
        """, (OFFICE,)).fetchall()
        db.execute("UPDATE album_search SET state='processing',total=?,updated=? WHERE ticket=?",
                   (len(photos), int(time.time()), ticket))
        db.commit()
        matches = []
        for index, (photo,) in enumerate(photos, start=1):
            if not permitted():
                raise PermissionError()
            original, thumb = paths(photo)
            try:
                image = decode_file(original, ["JPEG"])
                can_retry = max(image.size) == DETAIL_EDGE
            except InvalidImage:
                image = decode_file(thumb, ["JPEG"])
                can_retry = False
            with image:
                matched = self.score(query, image) >= self.threshold
            # Small faces in group shots may only be visible at the larger scale.
            if not matched and can_retry:
                if not permitted():
                    raise PermissionError()
                with decode_file(original, ["JPEG"], edge=RETRY_EDGE) as detail:
                    matched = self.score(query, detail) >= self.threshold
            if matched:
                matches.append(photo)
            if index % 10 == 0:
                db.execute("UPDATE album_search SET processed=?,updated=? WHERE ticket=?",
                           (index, int(time.time()), ticket))
                db.commit()

        # Linearize completion with withdrawal. Never publish a partial scan.
        db.execute("BEGIN IMMEDIATE")
        if not permitted():
            raise PermissionError()
        now = int(time.time())
        added = db.executemany("INSERT OR IGNORE INTO saved_photo VALUES (?, ?, ?, ?)",
                               [(OFFICE, member, photo, now) for photo in matches]).rowcount
        # Keep only the most recent matching receipt for each still-saved photo.
        db.executemany("""INSERT INTO saved_search_result(event,member_id,photo,actor,ticket)
                          VALUES (?,?,?,?,?) ON CONFLICT(event,member_id,photo)
                          DO UPDATE SET actor=excluded.actor, ticket=excluded.ticket""",
                       [(OFFICE, member, photo, actor, ticket) for photo in matches])
        db.execute("""UPDATE album_search SET state='ready',processed=total,found=?,added=?,unread=1,updated=?
                      WHERE ticket=?""", (len(matches), added, now, ticket))
