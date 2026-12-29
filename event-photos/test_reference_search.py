import unittest
from unittest.mock import patch

import album
import reference_search
import test_album
from searches import OFFICE
from vision import InvalidImage


class ReferenceSearchTest(unittest.TestCase):
    def setUp(self):
        test_album.AlbumTest.setUp(self)
        album.start(OFFICE, None, "synthetic")
        self.owner = "owner"
        self.actor = album.actor_key("s"*32, OFFICE, self.owner)
        album.change_consent(OFFICE, self.actor, True, self.owner)
        for color in ("red", "maroon", "blue", "lime"):
            (self.source / (color + ".jpg")).write_bytes(test_album.fixture(color))
        album.import_batch(OFFICE, self.source)
        album.authorize_album_search(OFFICE, "synthetic-only")
        with album.connect() as db:
            self.ids = {r["name"][:-4]:r["id"] for r in db.execute("SELECT name,id FROM photo")}
            for color in ("red", "blue", "lime"):
                db.execute("INSERT INTO saved_photo VALUES (?,?,?,?)", (OFFICE, self.owner, self.ids[color], 1))

    def compare(self, *names):
        return reference_search.search_saved(self.vision, self.owner, [self.ids[n] for n in names])

    def test_review_does_not_count_the_reference_or_change_saves(self):
        before = (self.private / "album.sqlite3").read_bytes()
        rows = self.compare("red")
        self.assertEqual(len(rows), 2)
        self.assertEqual(sum(row[3] for row in rows), 1)
        self.assertTrue(all(row[2] == 1 for row in rows))
        self.assertEqual(before, (self.private / "album.sqlite3").read_bytes())

    def test_mixed_or_ambiguous_saves_cannot_be_used_together(self):
        with self.assertRaisesRegex(InvalidImage, "mixed_references"):
            self.compare("blue", "red")
        with self.assertRaisesRegex(InvalidImage, "multiple_faces"):
            self.compare("lime")
        with self.assertRaises(ValueError):
            self.compare("red", "red")

    def test_consent_and_saved_selection_required(self):
        with self.assertRaises(PermissionError):
            self.compare("maroon")
        with self.assertRaises(PermissionError):
            reference_search.search_saved(self.vision, "other", [self.ids["red"]])
        album.change_consent(OFFICE, self.actor, False)
        with self.assertRaises(PermissionError):
            self.compare("red")

    def test_revocation_cancels_scan_and_wipes_vectors(self):
        vectors = []
        def stop(vision, path, references, edge):
            vectors.extend(references[0])
            album.change_consent(OFFICE, self.actor, False)
            return (1, 1)
        with patch.object(reference_search, "compare", side_effect=stop):
            with self.assertRaises(PermissionError):
                self.compare("red")
        self.assertEqual(len(vectors), 2)
        self.assertFalse(any(v.any() for v in vectors))

    def test_scope_required(self):
        album.disable_album_search(OFFICE)
        with self.assertRaises(PermissionError):
            self.compare("red")
