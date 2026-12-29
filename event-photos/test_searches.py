import threading
import time
import unittest
from unittest.mock import patch

import album
import searches
import test_album
from service import Service
from test_album import fixture
from PIL import Image


class OfficeSearchTest(unittest.TestCase):
    actor = test_album.AlbumTest.actor
    request = test_album.AlbumTest.request

    def setUp(self):
        test_album.AlbumTest.setUp(self)
        self.event = searches.OFFICE
        album.start(self.event, None, "synthetic")
        (self.source / "positive.jpg").write_bytes(fixture("red"))
        (self.source / "negative.jpg").write_bytes(fixture("blue"))
        album.import_batch(self.event, self.source)
        album.authorize_album_search(self.event, "synthetic")
        self.grant()
        self.addCleanup(self.wait_worker)

    def call(self, path="/search", body=None, member="fixture", **headers):
        return self.request("/" + self.event + path, body, HTTP_X_ALBUM_MEMBER=member,
                            HTTP_X_ALBUM_ACTOR=self.actor(self.event, member), **headers)

    def grant(self, member="fixture"):
        self.assertEqual(self.call("/consent", b"", member, HTTP_X_ALBUM_CONSENT=album.CONSENT_VERSION)[0], 200)

    def submit(self, color="red", member="fixture"):
        return self.call(body=fixture(color), member=member, HTTP_PREFER="respond-async")

    def wait_worker(self):
        until = time.monotonic() + 4
        while self.service.searches.running and time.monotonic() < until:
            time.sleep(.01)
        self.assertFalse(self.service.searches.running)

    def test_reload_acknowledge_and_duplicate_matches(self):
        self.assertEqual(self.call(), (200, {"state": "idle"}))
        self.assertEqual(self.submit("black")[1]["error"], "no_face")
        self.assertEqual(self.call()[1]["issue"], "no_face")
        self.assertEqual(self.submit("lime")[1]["error"], "multiple_faces")
        self.assertEqual(self.call()[1]["issue"], "multiple_faces")
        code, receipt = self.submit()
        self.assertEqual((code, receipt["state"]), (202, "queued"))
        self.wait_worker()
        self.service = Service("x" * 32, self.vision)
        done = self.call()[1]
        self.assertEqual((done["state"], done["found"], done["added"], done["processed"]), ("ready", 1, 1, 2))
        self.assertTrue(done["unread"])
        self.assertEqual(self.call(member="other")[1], {"state": "idle"})
        self.assertEqual(self.request("/out-of-office/search")[0], 403)
        self.assertEqual(self.request("/workshop/search")[0], 404)
        self.assertEqual(self.call(REQUEST_METHOD="PATCH", HTTP_X_ALBUM_TICKET=done["ticket"])[1]["unread"], False)
        self.assertEqual(self.submit()[0], 202)
        self.wait_worker()
        latest = self.call(REQUEST_METHOD="PATCH", HTTP_X_ALBUM_TICKET=receipt["ticket"])[1]
        self.assertTrue(latest["unread"])
        self.assertEqual((latest["found"], latest["added"]), (1, 0))
        self.assertEqual(len(self.call("/saved")[1]["ids"]), 1)
        self.assertEqual(self.submit("white")[0], 422)
        self.assertEqual(self.call("/consent", REQUEST_METHOD="DELETE")[0], 200)
        self.assertEqual(self.call()[1], {"state": "idle"})
        self.assertEqual(len(self.call("/saved")[1]["ids"]), 1)

    def test_empty_result_is_distinct_from_failure_and_interruption(self):
        self.vision.album_features = lambda image: []
        self.assertEqual(self.submit()[0], 202)
        self.wait_worker()
        self.assertEqual((self.call()[1]["state"], self.call()[1]["found"]), ("ready", 0))
        vectors = []
        def fail(query, image):
            vectors.append(query)
            if len(vectors) > 1:
                raise TimeoutError()
            return 1
        self.service.searches.score = fail
        self.submit()
        self.wait_worker()
        self.assertFalse(vectors[0].any())
        self.assertEqual(self.call()[1]["state"], "failed")
        self.assertFalse(self.call("/saved")[1]["ids"])
        with album.connect() as db:
            db.execute("UPDATE album_search SET state='processing', unread=0")
        searches.recover_searches()
        self.assertEqual(self.call()[1]["state"], "failed")
        self.assertTrue(self.call()[1]["unread"])

    def test_concurrency_deduplication_and_revocation_during_scan(self):
        entered, resume = threading.Event(), threading.Event()
        def blocked(query, image):
            entered.set()
            resume.wait(3)
            return 1
        self.service.searches.score = blocked
        try:
            first = self.submit()[1]
            self.assertTrue(entered.wait(2))
            self.assertEqual(self.call()[1]["state"], "processing")
            self.assertEqual(self.submit()[1]["ticket"], first["ticket"])
            self.grant("other")
            self.assertEqual(self.submit(member="other")[1]["state"], "queued")
            self.assertEqual(self.call("/consent", REQUEST_METHOD="DELETE")[0], 200)
            self.grant("third")
            self.submit(member="third")
            vector = self.service.searches.pending[self.actor(self.event, "third")][2]
            self.call("/consent", member="third", REQUEST_METHOD="DELETE")
            self.assertFalse(vector.any())
        finally:
            resume.set()
        self.wait_worker()
        self.assertEqual(self.call()[1]["state"], "idle")
        self.assertFalse(self.call("/saved")[1]["ids"])
        self.assertEqual(self.call(member="other")[1]["found"], 2)

    def test_only_large_misses_are_retried_and_saved_once(self):
        Image.new("RGB", (2400, 1200), "maroon").save(self.source / "group.jpg")
        Image.new("RGB", (2400, 1200), "red").save(self.source / "portrait.jpg")
        album.import_batch(self.event, self.source)
        album.authorize_album_search(self.event, "test")
        sizes = []

        def score(query, image):
            sizes.append(image.size)
            return float(image.width == searches.RETRY_EDGE or
                         (image.width == searches.DETAIL_EDGE and image.getpixel((0, 0))[0] > 180))

        with patch.object(self.service.searches, "score", side_effect=score):
            self.submit()
            self.wait_worker()
        self.assertEqual(sizes.count((1280, 640)), 2)
        self.assertEqual(sizes.count((1920, 960)), 1)
        self.assertEqual(len(sizes), 5)
        done = self.call()[1]
        self.assertEqual((done["processed"], done["total"], done["found"], done["added"]), (4, 4, 2, 2))
        self.assertEqual(len(self.call("/saved")[1]["ids"]), 2)

    def test_existing_saves_survive_upgrade_without_inventing_matches(self):
        with album.connect() as db:
            photo = db.execute("SELECT id FROM photo WHERE event=? LIMIT 1", (self.event,)).fetchone()[0]
            db.execute("DROP TABLE saved_search_result")
            db.execute("INSERT INTO saved_photo VALUES (?,?,?,?)", (self.event, "fixture", photo, 1))
        album.upgrade()
        album.upgrade()
        self.assertEqual(self.call("/saved")[1], {"ids": [photo]})
        with album.connect() as db:
            self.assertFalse(db.execute("PRAGMA foreign_key_check").fetchall())

    def test_saved_groups_follow_matches_and_forget_removed_or_withdrawn_links(self):
        with album.connect() as db:
            photos = dict(db.execute("SELECT name,id FROM photo WHERE event=?", (self.event,)))
        first, second = photos["positive.jpg"], photos["negative.jpg"]
        self.call("/saved/" + first, REQUEST_METHOD="PUT")
        self.assertEqual(self.call("/saved")[1], {"ids": [first]})
        self.submit("red")
        self.wait_worker()
        self.assertEqual(self.call()[1]["added"], 0)
        self.assertEqual(self.call("/saved")[1]["latest"], [first])
        self.assertEqual(self.call("/saved", member="other")[1], {"ids": []})
        self.submit("blue")
        self.wait_worker()
        saved = self.call("/saved")[1]
        self.assertEqual((saved["latest"], saved["previous"]), ([second], [first]))
        self.vision.album_features = lambda image: []
        self.submit()
        self.wait_worker()
        saved = self.call("/saved")[1]
        self.assertEqual(saved["latest"], [])
        self.assertCountEqual(saved["previous"], [first, second])
        self.call("/saved/" + first, REQUEST_METHOD="DELETE")
        self.call("/saved/" + first, REQUEST_METHOD="PUT")
        self.assertEqual(self.call("/saved")[1]["previous"], [second])
        self.call("/consent", REQUEST_METHOD="DELETE")
        self.grant()
        self.assertNotIn("previous", self.call("/saved")[1])
        self.assertCountEqual(self.call("/saved")[1]["ids"], [first, second])
        with album.connect() as db:
            self.assertEqual(db.execute("SELECT count(*) FROM saved_search_result").fetchone()[0], 0)

    def test_original_resolution_only_for_authorized_photos(self):
        Image.new("RGB", (2000, 1000), "red").save(self.source / "detail.jpg")
        album.import_batch(self.event, self.source)
        album.authorize_album_search(self.event, "test")
        (self.source / "later.jpg").write_bytes(fixture("maroon"))
        album.import_batch(self.event, self.source)
        sizes = []
        with patch.object(self.service.searches, "score", side_effect=lambda q, im: sizes.append(im.size) or 1):
            self.submit()
            self.wait_worker()
        self.assertIn((1280, 640), sizes)
        self.assertEqual(len(sizes), 3)
        self.assertEqual(self.call()[1]["found"], 3)
        with album.connect() as db:
            db.execute("UPDATE opt_in SET expires=0")
        self.assertEqual(self.call()[1]["state"], "idle")
        album.purge()
        with album.connect() as db:
            self.assertEqual(db.execute("SELECT count(*) FROM album_search").fetchone()[0], 0)
