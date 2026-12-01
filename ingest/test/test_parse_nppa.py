import os
import sys
import unittest

INGEST_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if INGEST_DIR not in sys.path:
    sys.path.insert(0, INGEST_DIR)

from parse_nppa import join_visual_lines, parse_pdf, parse_pdf_date


class TestParseNppa(unittest.TestCase):
    def test_join_visual_lines_preserves_mid_word_wraps(self):
        self.assertEqual(
            join_visual_lines(["TenofovirDisproxilFum", "arate (A) ", "+Lamivudine(B)+Efavir", "enz(C) "]),
            "TenofovirDisproxilFumarate (A) +Lamivudine(B)+Efavirenz(C)",
        )
        self.assertEqual(
            join_visual_lines(["Modified ", "release ", "Tablet ", "1000mg"]),
            "Modified release Tablet 1000mg",
        )

    def test_parse_pdf_date(self):
        self.assertEqual(parse_pdf_date("D:20260506150602+05'30'"), "2026-05-06T15:06:02+05:30")
        self.assertIsNone(parse_pdf_date(""))

    def test_real_cached_pdfs_if_present(self):
        raw_dir = os.path.join(INGEST_DIR, "raw")
        if not os.path.isdir(raw_dir):
            self.skipTest("ingest/raw not present")
        expected = {
            "anti-cancer.pdf": 131,
            "cardio.pdf": 66,
            "anti-diabetes.pdf": 11,
            "anti-hiv.pdf": 29,
            "anti-tb.pdf": 30,
        }
        for fname, count in expected.items():
            pdf_path = os.path.join(raw_dir, fname)
            if not os.path.exists(pdf_path):
                self.skipTest(f"{fname} missing in ingest/raw")
            parsed = parse_pdf(pdf_path)
            self.assertEqual(parsed["skipped_rows"], [], f"{fname} had skipped rows")
            serials = [r["serial_no"] for r in parsed["rows"]]
            self.assertEqual(serials, list(range(1, count + 1)), f"{fname} serial continuity failed")
            for r in parsed["rows"]:
                self.assertTrue(r["formulation"], f"{fname} #{r['serial_no']} empty formulation")
                self.assertTrue(r["price_raw"], f"{fname} #{r['serial_no']} empty price")


if __name__ == "__main__":
    unittest.main()
