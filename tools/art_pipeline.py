#!/usr/bin/env python3
"""
tools/art_pipeline.py — 《灵汐大陆 v13.0》立绘自动抠图、归一化与透明 WebP 打包管线

设计要点（针对统一纯深靛蓝背景 #0b1026 的 Nano Banana 样图）：
1. 自动从四边外缘采样真实背景色 RGB 均值，容错轻微 JPEG 压缩漂移；
2. 基于色彩欧氏距离 + scipy.ndimage 外边界连通洪泛（flood-fill）精准分离背景，
   确保角色内部深色眼睛/阴影/轮廓线 100% 不被误抠空；
3. 对角色外轮廓 1–2px 过渡带做平滑软 Alpha（反锯齿）+ 背景色溢色去除（Despill）；
4. 紧致包围盒裁剪 → 等比缩放留出统一呼吸边距 → 锚定底部居中放入 512x512 透明画布；
5. 导出无损/高质透明 WebP（quality=88, method=6）并打印体积与尺寸报告。
"""

import argparse
import os
import sys
import numpy as np
from PIL import Image
from scipy import ndimage


def estimate_bg_color(rgb: np.ndarray) -> np.ndarray:
    """从图像四条 12px 宽外边框采样中位背景色"""
    h, w, _ = rgb.shape
    m = min(12, h // 8, w // 8)
    border = np.concatenate([
        rgb[:m, :, :].reshape(-1, 3),
        rgb[-m:, :, :].reshape(-1, 3),
        rgb[:, :m, :].reshape(-1, 3),
        rgb[:, -m:, :].reshape(-1, 3),
    ], axis=0)
    return np.median(border, axis=0).astype(np.float32)


def cutout_bg(im: Image.Image, hard_thr: float = 20.0, soft_thr: float = 52.0) -> Image.Image:
    """外边界连通 + 封闭纯背景孔洞抠除 + 光晕软 Alpha + 轮廓去溢色"""
    rgb = np.array(im.convert('RGB'), dtype=np.float32)
    h, w, _ = rgb.shape
    bg = estimate_bg_color(rgb)

    dist = np.linalg.norm(rgb - bg[None, None, :], axis=2)

    # 1. 强背景种子：四边连通域（dist <= hard_thr）
    cand_bg = dist <= hard_thr
    labeled, num = ndimage.label(cand_bg)
    edge_labels = set(np.unique(labeled[0, :])) | set(np.unique(labeled[-1, :])) | \
                  set(np.unique(labeled[:, 0])) | set(np.unique(labeled[:, -1]))
    edge_labels.discard(0)
    bg_mask = np.isin(labeled, list(edge_labels))

    # 2. 封闭背景孔洞：鹿角/翅膀/尾巴围出的纯背景空腔（非常接近背景色且面积 >= 120px）
    hole_cand = (dist <= hard_thr * 0.78) & (~bg_mask)
    hl, hn = ndimage.label(hole_cand)
    if hn > 0:
        hsizes = ndimage.sum(hole_cand, hl, range(1, hn + 1))
        for idx, sz in enumerate(hsizes, 1):
            if sz >= 120:
                bg_mask |= (hl == idx)

    # 3. 紧邻背景的 3px 软过渡环（消除阶梯锯齿与发光水晶/轮廓暗圈）
    dilated = ndimage.binary_dilation(bg_mask, iterations=3)
    ring = dilated & (~bg_mask)

    alpha = np.ones((h, w), dtype=np.float32)
    alpha[bg_mask] = 0.0

    # 对发光晕/暗底半透明区域按色彩距离渐变软化，保留暖金/月白辉光而去掉深蓝底
    soft_a = np.clip((dist - hard_thr) / max(1e-3, (soft_thr - hard_thr)), 0.0, 1.0)
    alpha[ring] = np.minimum(alpha[ring], soft_a[ring])

    # 4. 去除孤立微小杂点
    fg_bin = alpha > 0.25
    fl, nf = ndimage.label(fg_bin)
    if nf > 0:
        sizes = ndimage.sum(fg_bin, fl, range(1, nf + 1))
        for idx, sz in enumerate(sizes, 1):
            if sz < 25:
                alpha[fl == idx] = 0.0

    # 5. 对半透明边缘与紧邻背景区域做背景色溢色去除（Despill）
    out_rgb = rgb.copy()
    edge = (alpha > 0.05) & (alpha < 0.99)
    if np.any(edge):
        ea = alpha[edge, None]
        unmixed = (rgb[edge] - bg[None, :] * (1.0 - ea)) / np.maximum(ea, 0.28)
        out_rgb[edge] = np.clip(unmixed, 0.0, 255.0)

    rgba = np.dstack([
        np.clip(out_rgb, 0, 255).astype(np.uint8),
        np.clip(alpha * 255.0, 0, 255).astype(np.uint8),
    ])
    return Image.fromarray(rgba, mode='RGBA')


def normalize_canvas(rgba: Image.Image, size: int = 512, fill_ratio: float = 0.86, bottom_pad: int = 24) -> Image.Image:
    """紧致裁剪 → 等比缩放 → 居中并锚定底部基线放入 size x size 透明画布（使用高阈值避免极淡边角噪点拉偏）"""
    arr = np.array(rgba)
    ys, xs = np.where(arr[:, :, 3] > 180)
    if len(xs) == 0:
        ys, xs = np.where(arr[:, :, 3] > 20)
    if len(xs) == 0:
        raise ValueError("抠图后前景为空，请检查阈值或背景色")
    x0, x1 = xs.min(), xs.max() + 1
    y0, y1 = ys.min(), ys.max() + 1
    crop = rgba.crop((x0, y0, x1, y1))

    cw, ch = crop.size
    max_w = int(size * fill_ratio)
    max_h = int(size * fill_ratio)
    scale = min(max_w / cw, max_h / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)

    canvas = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    px = (size - nw) // 2
    py = max(0, min(size - nh, size - nh - bottom_pad))
    canvas.paste(resized, (px, py), resized)
    return canvas


def process_one(src: str, dst: str, size: int = 512, quality: int = 88, hard_thr: float = 18.0, soft_thr: float = 42.0):
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    im = Image.open(src)
    rgba = cutout_bg(im, hard_thr=hard_thr, soft_thr=soft_thr)
    out = normalize_canvas(rgba, size=size)
    out.save(dst, format='WEBP', quality=quality, method=6)
    kb = os.path.getsize(dst) / 1024
    print(f"OK {os.path.basename(src)} -> {dst} ({size}x{size} RGBA WebP, {kb:.1f} KiB)")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src')
    ap.add_argument('dst')
    ap.add_argument('--size', type=int, default=512)
    ap.add_argument('--quality', type=int, default=88)
    ap.add_argument('--hard', type=float, default=18.0)
    ap.add_argument('--soft', type=float, default=42.0)
    args = ap.parse_args()
    process_one(args.src, args.dst, args.size, args.quality, args.hard, args.soft)


if __name__ == '__main__':
    main()
