import importlib.util
import json
from pathlib import Path
import re
import subprocess
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("check_design", Path(__file__).with_name("check-design.py"))
design = importlib.util.module_from_spec(spec)
spec.loader.exec_module(design)


class DesignQualityTest(unittest.TestCase):
    finding = {
        "antipattern": "gradient-text",
        "file": "make-it-fly-current/components/example.tsx",
        "snippet": "background-clip: text + gradient",
        "line": 7,
    }

    def test_a_known_finding_can_move_without_regressing(self):
        moved = {**self.finding, "line": 25}
        self.assertEqual(design.compare([self.finding], [moved]), ([], 0))

    def test_an_additional_instance_of_a_known_finding_is_new(self):
        added = {**self.finding, "line": 20}
        self.assertEqual(design.compare([self.finding], [self.finding, added]), ([added], 0))

    def test_a_fixed_finding_is_reported_as_removed(self):
        self.assertEqual(design.compare([self.finding], []), ([], 1))

    def test_a_finding_in_another_file_is_new(self):
        added = {**self.finding, "file": "make-it-fly-current/app/example.tsx"}
        self.assertEqual(design.compare([self.finding], [added]), ([added], 1))

    def test_detectors_with_incomplete_scans_fail(self):
        with patch.object(design.subprocess, "check_output", return_value=f"impeccable-engine {design.ENGINE}"):
            for code, output in ((1, "[]"), (2, "[]"), (0, "not-json")):
                with self.subTest(code=code, output=output):
                    with patch.object(design.subprocess, "run", return_value=subprocess.CompletedProcess([], code, output)):
                        with self.assertRaises(ValueError):
                            design.scan()

    def test_action_feedback_must_contrast_with_text_and_surfaces(self):
        css = design.TOKENS.read_text(encoding="utf-8")
        sidecar = json.loads(design.SIDECAR.read_text(encoding="utf-8"))
        for role in ("primary-hover", "secondary-pressed", "destructive-hover"):
            changed = re.sub(r"--ap-" + role + r":[^;]+;", "--ap-" + role + ": var(--ap-canvas);", css)
            issues = design.check_tokens(changed, sidecar)
            self.assertTrue(any(f"--ap-{role}/--ap-canvas" in issue for issue in issues))
            self.assertTrue(any(f"-ink/--ap-{role}" in issue for issue in issues))

    def test_dark_mode_contrast_is_checked_independently(self):
        css = design.TOKENS.read_text(encoding="utf-8")
        sidecar = json.loads(design.SIDECAR.read_text(encoding="utf-8"))
        self.assertEqual(design.check_tokens(css, sidecar), [])
        canvas = re.search(r"--ap-canvas:\s*([^;]+);", css)[1]
        _, dark_canvas = design.colors(canvas)
        changed, count = re.subn(r"(--ap-text:[^;]*,\s*)#[0-9a-fA-F]{3,6}(\);)",
                                 rf"\g<1>{dark_canvas}\2", css)
        self.assertEqual(count, 1)
        issues = design.check_tokens(changed, sidecar)
        self.assertTrue(any("escuro --ap-text/--ap-canvas" in issue for issue in issues))
        self.assertFalse(any("claro --ap-text/" in issue for issue in issues))


if __name__ == "__main__":
    unittest.main()
