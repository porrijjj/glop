"""A made-up area proves the core works without knowing any real one. python -m unittest discover -s tests"""
import copy
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from status import WORDS, Invalid, status  # noqa: E402

AREA = {
    "format": 1, "id": "cakes", "name": "Cakes",
    "stages": [{"id": "bake", "name": "Bake", "goal": "Bake it.", "done": "Cooked through."},
               {"id": "ice", "name": "Ice", "goal": "Cover it.", "done": "Smooth."}],
    "checks": [{"id": "taste", "name": "Taste", "proves": "It is good.", "stages": ["bake", "ice"], "required": True, "evidence": False},
               {"id": "photo", "name": "Photo", "proves": "It looks right.", "stages": ["ice"], "required": False, "evidence": True}],
    "tools": [{"id": "oven", "name": "Oven", "use": "Heat.", "stages": ["bake"], "run": "oven 180"}],
    "approval": {"by": ["person"], "open_results": "block"},
    "data": {"step": {"type": "object", "additionalProperties": False, "properties": {"degrees": {"type": "number"}}}},
}


def step(stage, letter):
    return {"part": "sponge", "stage": stage, "maker": "Ann", "files": [{"path": f"{stage}.txt", "sha256": letter * 64}]}


def approve(asset, i):
    """Review the revision that exists right now."""
    s = asset["steps"][i]
    s.pop("report", None)
    revision = status(AREA, asset)[f"{s['part']}.{s['stage']}"]["revision"]
    s["report"] = {"revision": revision, "results": [{"check": "taste", "outcome": "pass", "finding": "Good."}],
                   "review": {"by": "Bo", "kind": "person", "verdict": "approved", "finding": "Lovely."}}


class Core(unittest.TestCase):
    def setUp(self):
        self.asset = {"format": 1, "area": "cakes", "id": "lemon", "name": "Lemon", "parts": [{"id": "sponge", "name": "Sponge"}],
                      "steps": [step("bake", "a"), step("ice", "b")]}
        approve(self.asset, 0)
        approve(self.asset, 1)

    def states(self):
        return [r["status"] for r in status(AREA, self.asset).values()]

    def refuse(self, message, area=AREA):
        with self.assertRaisesRegex(Invalid, message):
            status(area, self.asset)

    def test_approved(self):
        self.assertEqual(self.states(), ["approved", "approved"])

    def test_unreviewed_then_waiting(self):
        del self.asset["steps"][0]["report"]
        self.assertEqual(self.states(), ["in review", "waiting"])

    def test_not_started(self):
        self.asset["steps"][0] = {"part": "sponge", "stage": "bake"}
        self.assertEqual(self.states(), ["ready", "waiting"])

    def test_edit_clears_approval(self):
        self.asset["steps"][1]["files"][0]["sha256"] = "c" * 64
        self.assertEqual(self.states(), ["approved", "changed"])

    def test_upstream_edit_reopens_later_work_even_after_reapproval(self):
        self.asset["steps"][0]["files"][0]["sha256"] = "c" * 64
        self.assertEqual(self.states(), ["changed", "waiting"])
        approve(self.asset, 0)
        self.assertEqual(self.states(), ["approved", "changed"])

    def test_failed_check(self):
        report = self.asset["steps"][1]["report"]
        del report["review"]
        report["results"][0]["outcome"] = "fail"
        self.assertEqual(self.states(), ["approved", "needs changes"])

    def test_status_cannot_be_written(self):
        self.asset["steps"][0]["status"] = "approved"
        self.refuse("status")

    def test_approval_must_be_earned(self):
        good = copy.deepcopy(self.asset)
        for outcome, message in (("fail", "failed result"), ("open", "open result")):
            self.asset = copy.deepcopy(good)
            self.asset["steps"][0]["report"]["results"][0]["outcome"] = outcome
            self.refuse(message)
        self.asset = copy.deepcopy(good)
        self.asset["steps"][0]["report"]["results"] = []
        self.refuse("approved without taste")

    def test_open_results_follow_the_area(self):
        self.asset["steps"][1]["report"]["results"][0]["outcome"] = "open"
        relaxed = {**AREA, "approval": {"by": ["person"], "open_results": "allowed"}}
        self.assertEqual(status(relaxed, self.asset)["sponge.ice"]["status"], "approved")

    def test_reviewer(self):
        review = self.asset["steps"][0]["report"]["review"]
        review["by"] = " ann"
        self.refuse("own work")
        review.update(by="Bo", kind="agent")
        self.refuse("review by person")

    def test_only_declared_checks(self):
        results = self.asset["steps"][0]["report"]["results"]
        results.append({"check": "photo", "outcome": "pass", "finding": "Nice."})
        self.refuse("not a check for this stage")

    def test_evidence(self):
        self.asset["steps"][1]["report"]["results"].append({"check": "photo", "outcome": "pass", "finding": "Nice."})
        self.refuse("needs evidence")

    def test_same_check_in_two_places(self):
        results = self.asset["steps"][0]["report"]["results"]
        results.append({**results[0], "where": "Edge"})
        self.assertEqual(self.states(), ["approved", "approved"])
        results.append({**results[0], "where": "Edge"})
        self.refuse("reported twice")

    def test_own_data_is_declared(self):
        self.asset["steps"][0]["data"] = {"degrees": 180}
        self.assertEqual(self.states(), ["approved", "approved"])
        self.asset["steps"][0]["data"] = {"hack": True}
        self.refuse("hack")
        del self.asset["steps"][0]["data"]
        self.asset["data"] = {}
        self.refuse("declares no asset data")

    def test_bad_plan(self):
        self.asset["steps"][0]["after"] = ["sponge.ice"]
        self.refuse("wait for each other")
        self.asset["steps"][0]["after"] = ["jam.bake"]
        self.refuse("unknown step")

    def test_paths_stay_inside_the_project(self):
        for path in ("../x", "/x", "C:/x", "a/../../x", "a\\x"):
            self.asset["steps"][0]["files"][0]["path"] = path
            self.refuse("path")

    def test_retired_words(self):
        area = copy.deepcopy(AREA)
        area["stages"][0]["name"] = "Validation"
        self.refuse("say check, not validation", area)

    def test_each_word_has_one_meaning(self):
        old = [w for entry in WORDS.values() for w in entry["not"]]
        self.assertEqual(len(old), len(set(old)))
        self.assertFalse(set(old) & set(WORDS))

    def test_core_names_no_area(self):
        for path in [ROOT / "status.py", ROOT / "words.json", *(ROOT / "schema").glob("*.json")]:
            self.assertIsNone(re.search(r"sound|audio|music|mesh|model|glb|wav|vfx", path.read_text("utf-8"), re.I), path.name)


if __name__ == "__main__":
    unittest.main()
