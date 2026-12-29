"""Read-only experiment for explicitly selected, single-person saved photos."""
from contextlib import closing
import sqlite3
import time

import numpy as np
from PIL import ImageOps

import album
from album import CONSENT_VERSION, active, active_album_scope, active_consent, paths, search_guard
from searches import OFFICE, RETRY_EDGE
from service import ALBUM_MATCH_THRESHOLD
from vision import DETAIL_EDGE, InvalidImage, decode_file

# Scores below the normal match threshold are for human review only.
REVIEW_FLOOR = 0.36


def wipe(vectors):
    for vector in vectors:
        vector.fill(0)


def single(vision, image):
    vectors = vision.features(image, selfie=True)
    if len(vectors) != 1:
        wipe(vectors)
        raise InvalidImage("single_face_required")
    return vectors[0]


def reference_views(vision, path):
    """Keep the standard query for measurement, plus aligned views of the same face."""
    views = []
    try:
        with decode_file(path, ["JPEG"]) as image:
            views.append(single(vision, image))
            with ImageOps.mirror(image) as mirror:
                views.append(single(vision, mirror))
        with decode_file(path, ["JPEG"], edge=RETRY_EDGE) as detail:
            views.append(single(vision, detail))
            with ImageOps.mirror(detail) as mirror:
                views.append(single(vision, mirror))
        average = np.mean(views, axis=0)
        try:
            norm = np.linalg.norm(average)
            if not np.isfinite(norm) or norm < .5:
                raise InvalidImage("inconsistent_views")
            average /= norm
            if any(float(average @ view) < .5 for view in views):
                raise InvalidImage("inconsistent_views")
            return views[0].copy(), average.copy()
        finally:
            average.fill(0)
    finally:
        wipe(views)


def compare(vision, path, references, edge):
    with decode_file(path, ["JPEG"], edge=edge) as image:
        faces = vision.album_features(image)
    baseline = enhanced = -1.
    try:
        for face in faces:
            for original, average in references:
                baseline = max(baseline, float(original @ face))
                enhanced = max(enhanced, float(average @ face))
        return baseline, enhanced
    finally:
        wipe(faces)


def search_saved(vision, member, selected, *, progress=None):
    """Return positions for this inventory only, never photo IDs or vectors."""
    if not 1 <= len(selected) <= 6 or len(set(selected)) != len(selected):
        raise ValueError("Selecione de uma a seis fotos distintas.")
    references = []
    try:
        with search_guard(), closing(sqlite3.connect((album.ROOT / "album.sqlite3").as_uri() + "?mode=ro", uri=True)) as db:
            db.row_factory = sqlite3.Row
            db.execute("PRAGMA query_only=ON")
            actors = db.execute("""SELECT actor FROM opt_in
                WHERE event=? AND member_id=? AND expires>? AND version=?""",
                (OFFICE, member, time.time(), CONSENT_VERSION)).fetchall()
            if len(actors) != 1:
                raise PermissionError("Aceite inválido ou ausente.")
            actor = actors[0][0]
            photos = db.execute("""SELECT p.id, f.photo IS NOT NULL AS approved, s.photo IS NOT NULL AS saved
                FROM photo p LEFT JOIN saved_photo s ON s.event=p.event AND s.photo=p.id AND s.member_id=?
                LEFT JOIN album_face_photo f ON f.event=p.event AND f.photo=p.id
                WHERE p.event=? AND p.state='ready' ORDER BY p.rowid""", (member, OFFICE)).fetchall()
            sources = {p["id"] for p in photos if p["approved"] and p["saved"] and p["id"] in selected}
            if sources != set(selected):
                raise PermissionError("A referência precisa estar salva nesta conta e autorizada.")

            def check():
                if not (active(db, OFFICE) and active_consent(db, OFFICE, actor) and active_album_scope(db, OFFICE)):
                    raise PermissionError("Busca sem autorização.")
                for photo in selected:
                    if not db.execute("SELECT 1 FROM saved_photo WHERE event=? AND member_id=? AND photo=?",
                                      (OFFICE, member, photo)).fetchone():
                        raise PermissionError("A referência foi removida.")

            for photo in selected:
                check()
                pair = reference_views(vision, paths(photo)[0])
                references.append(pair)
                if any(float(pair[1] @ other[1]) < ALBUM_MATCH_THRESHOLD for other in references[:-1]):
                    raise InvalidImage("mixed_references")

            scores = []
            todo = [(number, p) for number, p in enumerate(photos, 1) if p["approved"] and p["id"] not in sources]
            for done, (number, photo) in enumerate(todo, 1):
                check()
                path = paths(photo["id"])[0]
                baseline, combined = compare(vision, path, references, DETAIL_EDGE)
                best = max(baseline, combined)
                if best < ALBUM_MATCH_THRESHOLD:
                    check()
                    best = max(best, *compare(vision, path, references, RETRY_EDGE))
                if best >= REVIEW_FLOOR:
                    scores.append((number, baseline, best, bool(photo["saved"])))
                if progress and (done % 25 == 0 or done == len(todo)):
                    progress(done, len(todo), sum(row[2] >= ALBUM_MATCH_THRESHOLD for row in scores))
            check()
            return scores
    finally:
        for pair in references:
            wipe(pair)
