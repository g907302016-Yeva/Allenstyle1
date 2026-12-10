#!/usr/bin/env python3
"""
人物抠图自动颈部枢轴测算与头身骨骼拆分工具（rig_head_split.py）

功能：
1. 自动裁切透明 PNG 四周多余留白；
2. 扫描人物上半身轮廓收窄处自动定位颈部枢轴（或手动指定 --pivot-x / --pivot-y）；
3. 生成带 14px 柔和重叠羽化带的 *_head.png 与 *_body.png，确保头部微晃（±2°~3°）时颈部永不露缝；
4. 自动写入或更新目标项目的 characterRigs.json，开箱即用配合 CollageKit 的 <HeroCutout />。

用法示例：
  python3 scripts/rig_head_split.py \
    --input public/assets/cutouts/cut_hero.png \
    --rigs-dir public/assets/rigs_v4 \
    --json src/components/characterRigs.json \
    [--pivot-y 26.0] [--pivot-x 50.0] [--half-w 120]
"""
import argparse
import json
import os
import numpy as np
from PIL import Image


def detect_neck_pivot(arr: np.ndarray):
    """扫描人物顶部 8%~36% 区间，寻找水平宽度局部最窄的颈部收口行。"""
    h, w = arr.shape[:2]
    alpha = arr[..., 3]
    best_row = int(h * 0.24)
    best_width = 10**9
    best_cx = w * 0.5

    # 先找到头部最宽处（太阳穴/双耳）所在行，再在其下方寻找最窄颈部
    head_max_w = 0
    head_peak_row = int(h * 0.10)
    for pct in range(5, 22):
        r = int(h * pct / 100.0)
        cols = np.where(alpha[r] > 30)[0]
        if len(cols) > 0:
            span = int(cols.max() - cols.min())
            if span > head_max_w:
                head_max_w = span
                head_peak_row = r

    search_start = max(head_peak_row + int(h * 0.03), int(h * 0.12))
    search_end = min(h - 1, int(h * 0.36))
    for r in range(search_start, search_end, 2):
        cols = np.where(alpha[r] > 30)[0]
        if len(cols) > 0:
            span = int(cols.max() - cols.min())
            if span < best_width:
                best_width = span
                best_row = r
                best_cx = (cols.min() + cols.max()) / 2.0

    pivot_y = round((best_row / h) * 100.0 + 1.5, 1)
    pivot_x = round((best_cx / w) * 100.0, 1)
    half_w = max(75, int(best_width * 0.72))
    return pivot_x, pivot_y, half_w


def main():
    parser = argparse.ArgumentParser(description="人物抠图自动颈部测算与头身骨骼拆分")
    parser.add_argument("--input", required=True, help="输入透明 PNG 路径")
    parser.add_argument("--rigs-dir", required=True, help="输出头身图层目录（如 public/assets/rigs_v4）")
    parser.add_argument("--json", required=True, help="characterRigs.json 路径")
    parser.add_argument("--asset-prefix", default="assets/rigs_v4", help="写入 JSON 的相对路径前缀")
    parser.add_argument("--pivot-x", type=float, default=None, help="手动指定颈部 X 百分比（0..100）")
    parser.add_argument("--pivot-y", type=float, default=None, help="手动指定颈部 Y 百分比（0..100）")
    parser.add_argument("--half-w", type=int, default=None, help="头部水平遮罩半宽（像素，防切入双肩）")
    parser.add_argument("--pad", type=int, default=10, help="裁切四周留白像素")
    args = parser.parse_args()

    im = Image.open(args.input).convert("RGBA")
    arr = np.array(im)
    ys, xs = np.where(arr[..., 3] > 15)
    if len(ys) == 0:
        raise RuntimeError(f"输入图片完全透明：{args.input}")

    y0 = max(0, int(ys.min()) - args.pad)
    y1 = min(arr.shape[0], int(ys.max()) + args.pad + 1)
    x0 = max(0, int(xs.min()) - args.pad)
    x1 = min(arr.shape[1], int(xs.max()) + args.pad + 1)
    cropped = arr[y0:y1, x0:x1]
    Image.fromarray(cropped).save(args.input)

    h, w = cropped.shape[:2]
    auto_px, auto_py, auto_hw = detect_neck_pivot(cropped)
    pivot_x = args.pivot_x if args.pivot_x is not None else auto_px
    pivot_y = args.pivot_y if args.pivot_y is not None else auto_py
    half_w = args.half_w if args.half_w is not None else auto_hw

    neck_y = int(h * pivot_y / 100.0)
    cx = int(w * pivot_x / 100.0)
    yy, xx = np.mgrid[0:h, 0:w]

    # 头部羽化蒙版 + 水平限宽保护（绝不把双肩切入头部旋转层）
    head_v = np.clip((neck_y + 12 - yy) / 20.0, 0.0, 1.0)
    head_h = np.clip((half_w + 18 - np.abs(xx - cx)) / 18.0, 0.0, 1.0)
    head_mask = head_v * head_h

    # 身体保留颈线向上 10px 重叠区，确保微晃旋转永不裂开白缝
    body_v = np.clip((yy - (neck_y - 12)) / 18.0, 0.0, 1.0)
    body_mask = np.maximum(body_v, 1.0 - head_h)

    f_arr = cropped.astype(np.float32)
    head = f_arr.copy()
    head[..., 3] = f_arr[..., 3] * head_mask
    body = f_arr.copy()
    body[..., 3] = f_arr[..., 3] * body_mask

    os.makedirs(args.rigs_dir, exist_ok=True)
    asset_name = os.path.basename(args.input)
    stem = os.path.splitext(asset_name)[0]
    head_fn = f"{stem}_head.png"
    body_fn = f"{stem}_body.png"
    Image.fromarray(head.astype(np.uint8)).save(os.path.join(args.rigs_dir, head_fn))
    Image.fromarray(body.astype(np.uint8)).save(os.path.join(args.rigs_dir, body_fn))

    rigs = {}
    if os.path.exists(args.json):
        with open(args.json, "r", encoding="utf-8") as f:
            rigs = json.load(f)

    rigs[asset_name] = {
        "head": f"{args.asset_prefix}/{head_fn}",
        "body": f"{args.asset_prefix}/{body_fn}",
        "pivotX": pivot_x,
        "pivotY": pivot_y,
        "w": w,
        "h": h,
    }
    os.makedirs(os.path.dirname(args.json), exist_ok=True)
    with open(args.json, "w", encoding="utf-8") as f:
        json.dump(rigs, f, indent=2, ensure_ascii=False)

    print(
        f"✅ RIG OK: {asset_name} ({w}x{h}) | pivot=({pivot_x}%, {pivot_y}%) | half_w={half_w}px"
    )


if __name__ == "__main__":
    main()
