#!/usr/bin/env python3
"""
纸媒拼贴纪录片静态自查审计脚本（audit_v7.py）

自动扫描目标 Remotion 项目并核验以下硬指标：
1. 跨幕非相邻素材复用检查（原则：零跨幕重复，相邻场景应合并为同一固定锚定舞台）；
2. 实拍视频素材时长占比检查（原则：>= 20% 全片总时长）；
3. 幕级时长检查（拦截 < 1.5s 的超短孤幕及提醒排查内部 < 0.5s 子节拍）。

用法：
  python3 scripts/audit_v7.py /path/to/your-remotion-project
"""
import glob
import json
import os
import re
import subprocess
import sys


def ffprobe_duration(path: str) -> float:
    try:
        out = subprocess.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                path,
            ],
            text=True,
        ).strip()
        return float(out)
    except Exception:
        return 0.0


def main():
    if len(sys.argv) < 2:
        print("Usage: python3 scripts/audit_v7.py <project_root>")
        sys.exit(1)

    root = os.path.abspath(sys.argv[1])
    src_dir = os.path.join(root, "src")
    main_tsx = os.path.join(src_dir, "MainVideo.tsx")
    timeline_json = os.path.join(src_dir, "timelineData.json")

    if not os.path.exists(main_tsx):
        print(f"❌ 未找到 {main_tsx}")
        sys.exit(1)

    main_txt = open(main_tsx, encoding="utf-8").read()
    active_rel = re.findall(r'from\s+["\']\./(scenes/[^"\']+)["\']', main_txt)
    print(f"=== 1. 活跃幕文件 ({len(active_rel)} 个) ===")
    print(" ", ", ".join(active_rel))

    # 剥离注释后扫描所有静态素材引用（避免注释中提及组件名误报）
    assets = {}
    for rel in active_rel:
        fp = os.path.join(src_dir, f"{rel}.tsx")
        if not os.path.exists(fp):
            continue
        raw = open(fp, encoding="utf-8").read()
        code = re.sub(r"/\*[\s\S]*?\*/", "", raw)
        code = re.sub(r"//.*", "", code)
        scene_name = os.path.basename(fp)
        for m in re.findall(r'asset=["\']([^"\']+)["\']', code):
            assets.setdefault(m.split("/")[-1], []).append(scene_name)
        for m in re.findall(r'staticFile\(["\']([^"\']+)["\']\)', code):
            assets.setdefault(m.split("/")[-1], []).append(scene_name)

    print("\n=== 2. 跨幕素材复用审计 ===")
    cross_reused = [
        (k, v) for k, v in sorted(assets.items()) if len(set(v)) > 1
    ]
    same_scene_multi = [
        (k, v) for k, v in sorted(assets.items()) if len(set(v)) == 1 and len(v) > 1
    ]
    if not cross_reused:
        print(f"✅ 跨幕素材复用 = 0（共使用 {len(assets)} 个独立素材）")
    else:
        print(f"⚠️ 发现 {len(cross_reused)} 项跨幕复用（请核查是否应替换为专属素材或合并固定锚定）：")
        for k, v in cross_reused:
            print(f"   - {k} -> {v}")
    if same_scene_multi:
        print("ℹ️ 同幕内多处引用（请确认非消失再重现，如碎砖/多枚戒指阵列属正常）：")
        for k, v in same_scene_multi:
            print(f"   - {k} ({len(v)}x in {v[0]})")

    print("\n=== 3. 实拍视频占比审计 (>= 20% 达标线) ===")
    total_dur = 0.0
    if os.path.exists(timeline_json):
        td = json.load(open(timeline_json, encoding="utf-8"))
        total_dur = float(td.get("durationSec", 0.0))
        fps = float(td.get("fps", 30.0))
        print(f"全片时长: {total_dur:.2f}s (fps={fps:.0f})")
        for sk, sv in td.get("scenes", {}).items():
            dur_s = sv["duration"] / fps
            if dur_s < 1.5:
                print(f"  ⚠️ 超短幕警告: {sk} = {dur_s:.2f}s (< 1.5s)")
    vid_files = sorted(glob.glob(os.path.join(root, "public", "assets", "videos", "*.mp4")))
    vid_sum = 0.0
    for vf in vid_files:
        d = ffprobe_duration(vf)
        vid_sum += d
        print(f"  - {os.path.basename(vf)}: {d:.2f}s")
    if total_dur > 0:
        ratio = vid_sum / total_dur * 100.0
        status = "✅ 达标" if ratio >= 20.0 else "⚠️ 低于 20% 红线"
        print(f"实拍素材总时长: {vid_sum:.2f}s / {total_dur:.2f}s = {ratio:.1f}% ({status})")


if __name__ == "__main__":
    main()
