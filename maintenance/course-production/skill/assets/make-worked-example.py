"""生成原创示例 PDF。依赖 PyMuPDF。"""
import argparse
from pathlib import Path

import fitz


def main():
    parser = argparse.ArgumentParser(description="生成可定位的阈值示例讲义")
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    if args.output.exists() or args.output.is_symlink():
        parser.error("输出 PDF 已存在")

    with fitz.open() as document:
        page = document.new_page(width=595, height=842)
        title = (0.08, 0.19, 0.25)
        accent = (0.04, 0.35, 0.37)
        muted = (0.32, 0.37, 0.40)
        page.insert_text((56, 77), "FIELD NOTES / A SHORT WORKED EXAMPLE", fontsize=9, color=accent)
        page.insert_text((56, 116), "When does a sensor alert?", fontsize=27, color=title)
        page.insert_text((56, 145), "Check a fixed threshold against the current reading.", fontsize=12, color=muted)

        page.insert_text((56, 180), "§P1§", fontsize=2, color=(1, 1, 1))
        page.insert_text((56, 215), "1. Set the threshold", fontsize=18, color=title)
        page.insert_text((56, 251), "Threshold = 4", fontsize=16, color=accent)
        page.insert_text((56, 280), "Reading = 4", fontsize=16, color=title)

        page.insert_text((56, 365), "§P2§", fontsize=2, color=(1, 1, 1))
        page.insert_text((56, 401), "2. Compare and respond", fontsize=18, color=title)
        page.draw_rect(fitz.Rect(52, 420, 191, 466), color=accent, fill=(0.92, 0.97, 0.97))
        page.draw_rect(fitz.Rect(279, 420, 418, 466), color=accent, fill=(0.92, 0.97, 0.97))
        page.insert_text((71, 449), "Compare", fontsize=14, color=title)
        page.insert_text((300, 449), "Send alarm", fontsize=14, color=title)
        page.insert_text((56, 514), "x >= 4", fontsize=17, color=title)
        page.insert_text((56, 542), "Equality counts: a reading of 4 already triggers an alert.",
                         fontsize=12, color=muted)
        document.save(str(args.output), garbage=4, deflate=True)


if __name__ == "__main__":
    main()
