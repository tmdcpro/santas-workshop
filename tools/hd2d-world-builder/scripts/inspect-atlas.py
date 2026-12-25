"""Report safe slice rectangles in a roughly regular RGBA sprite sheet. Requires Pillow.
Never changes the source image. Exit 2 means some cells require manual review.
"""
import argparse
import json
import math
from pathlib import Path
import statistics
import sys


def inspect_atlas(image, columns, rows, threshold):
    if not 1 <= threshold <= 255:
        raise ValueError("Alpha threshold must be in 1..255")
    if not 1 <= columns <= image.width or not 1 <= rows <= image.height:
        raise ValueError("Grid outside image dimensions")
    if "A" not in image.getbands() and "transparency" not in image.info:
        raise ValueError("Expected an image with transparency, not a flat color atlas")
    mask = image.convert("RGBA").getchannel("A").point([0 if i < threshold else 255 for i in range(256)])
    if mask.getextrema() != (0, 255):
        raise ValueError("Expected foreground and transparent background at this threshold")
    findings, cells = [], []

    def cuts(projection, count, label):
        length = len(projection)
        marks = [0]
        for k in range(1, count):
            nominal = round(k * length / count)
            slack = max(1, math.floor(length / count * .34))
            start, stop = max(1, nominal-slack), min(length, nominal+slack+1)
            clear = [i for i in range(start, stop) if not projection[i-1] and not projection[i]]
            if clear:
                # Stay near the intended boundary while leaving a small buffer on both sides.
                wide = [i for i in clear if not any(projection[max(0,i-3):i+3])]
                line = min(wide or clear, key=lambda i: abs(i-nominal))
            else:
                line = nominal
                findings.append(f"{label} {k}: no transparent gutter, check both neighbours")
            marks.append(line)
        return marks + [length]

    ys = cuts(mask.getprojection()[1], rows, "row")
    for row, (y0, y1) in enumerate(zip(ys, ys[1:])):
        band = mask.crop((0, y0, image.width, y1))
        xs = cuts(band.getprojection()[0], columns, f"row {row+1} column")
        for col, (x0, x1) in enumerate(zip(xs, xs[1:])):
            cell = band.crop((x0, 0, x1, y1-y0))
            box = cell.getbbox()
            item = {"row": row+1, "column": col+1, "bounds": None}
            cells.append(item)
            label = f"cell {row+1},{col+1}"
            if not box:
                findings.append(label + ": empty")
                continue
            x, y, X, Y = box
            if x == 0 or y == 0 or X == cell.width or Y == cell.height:
                findings.append(label + ": opaque pixels at edge, check clipping")
            # Estimate from bottom ink, not the centre of a leaning tree or an overhanging lamp.
            foot = cell.crop((x, max(y, Y-max(1, (Y-y)//40)), X, Y))
            ink = [i for i, value in enumerate(foot.getprojection()[0]) if value]
            cx = x0+x+statistics.median(ink)
            item.update(bounds=[x+x0, y+y0, X-x, Y-y], footHint=[round(cx, 1), Y+y0-1],
                        belowNominalRowPx=max(0, Y+y0-round((row+1)*image.height/rows)))
    return {"size": list(image.size), "grid": [columns, rows], "alphaThreshold": threshold,
            "coordinates": "top-left pixel origin; bounds x,y,width,height; footHint absolute x,y",
            "safeGutters": not findings, "review": findings, "cells": cells}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("image", type=Path)
    parser.add_argument("columns", type=int)
    parser.add_argument("rows", type=int)
    parser.add_argument("--alpha", type=int, default=32)
    args = parser.parse_args()
    try:
        from PIL import Image
    except ImportError:
        parser.error("Install Pillow in your Python environment or inspect the transparent gaps by hand")
    try:
        with Image.open(args.image) as image:
            report = inspect_atlas(image, args.columns, args.rows, args.alpha)
    except (OSError, ValueError) as error:
        parser.error(str(error))
    print(json.dumps(report, indent=2))
    return 0 if report["safeGutters"] else 2


if __name__ == "__main__":
    sys.exit(main())
