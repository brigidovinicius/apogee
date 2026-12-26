"""Negative tests only mutate synthetic copies of the audited documents."""
from pathlib import Path
import hashlib
import os
import runpy
import shutil
import tempfile
import unittest
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
verify = runpy.run_path(str(HERE / "verify_ux.py"))["verify"]
engine = runpy.run_path(str(HERE / "ux_engine.py"))["approved_engine"]


class UXSecurity(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.skills = self.root / ".agents/skills"
        self.skills.mkdir(parents=True, mode=0o755)
        source = HERE.parent / ".agents/skills"
        for name in ("break-ui", "web-design-guidelines", "apogee-ux-review"):
            if (source / name).exists():
                shutil.copytree(source / name, self.skills / name, symlinks=True)
        self.manifest = self.skills / "ux.sha256"
        shutil.copy2(source / "ux.sha256", self.manifest)
        self.catalogue = self.skills / "break-ui/CATALOG.md"
        verify(self.root)

    def test_extra_file(self):
        (self.catalogue.parent / ".extra").write_text("extra")
        with self.assertRaisesRegex(ValueError, "extras"):
            verify(self.root)

    def test_missing_file(self):
        self.catalogue.unlink()
        with self.assertRaisesRegex(ValueError, "ausentes"):
            verify(self.root)

    def test_changed_text_and_rewritten_manifest(self):
        before = hashlib.sha256(self.catalogue.read_bytes()).hexdigest()
        self.catalogue.write_bytes(b"changed")
        with self.assertRaisesRegex(ValueError, "conteúdo"):
            verify(self.root)
        after = hashlib.sha256(b"changed").hexdigest()
        self.manifest.write_text(self.manifest.read_text().replace(before, after))
        with self.assertRaisesRegex(ValueError, "manifesto"):
            verify(self.root)

    def test_symlink_file_and_directory(self):
        target = self.root / "same"
        self.catalogue.rename(target)
        self.catalogue.symlink_to(target)
        with self.assertRaises(ValueError):
            verify(self.root)
        self.catalogue.unlink()
        target.rename(self.catalogue)
        self.catalogue.parent.rename(target)
        self.catalogue.parent.symlink_to(target, target_is_directory=True)
        with self.assertRaises(ValueError):
            verify(self.root)

    def test_unexpected_permissions(self):
        for mode in (0o755, 0o666):
            self.catalogue.chmod(mode)
            with self.assertRaises(ValueError):
                verify(self.root)

    def test_changed_local_matrix(self):
        matrix = self.skills / "apogee-ux-review/references/percursos.md"
        matrix.write_text("changed")
        with self.assertRaisesRegex(ValueError, "conteúdo"):
            verify(self.root)

    def test_hardlink(self):
        os.link(self.catalogue, self.root / "alias")
        with self.assertRaises(ValueError):
            verify(self.root)

    def test_review_markers_in_build(self):
        inspect = runpy.run_path(str(HERE / "check_ux_bundle.py"))["inspect"]
        build = self.root / ".next"
        build.mkdir()
        with self.assertRaises(ValueError):
            inspect(build)
        (build / "BUILD_ID").write_text("local")
        for name in ("static", "server", "standalone"):
            (build / name).mkdir()
            (build / name / "entry.js").write_text("export default 1")
        self.assertEqual(inspect(build), 3)
        for name, content in (("server/demo.js", "review-event-1"),
                              ("standalone/offer-preview.tsx", "example"),
                              ("static/view.js", "apogee-ux-review"),
                              ("standalone/.env", "synthetic")):
            path = build / name
            path.write_text(content)
            with self.assertRaises(ValueError) as failure:
                inspect(build)
            self.assertNotIn(content, str(failure.exception))
            path.unlink()

    def test_unapproved_engine_override(self):
        binary = self.root / "fake"
        binary.write_bytes(b"not an engine")
        binary.chmod(0o700)
        with patch.dict(os.environ, {"IMPECCABLE_BIN": str(binary)}):
            with self.assertRaises(ValueError):
                engine()


if __name__ == "__main__":
    unittest.main()
