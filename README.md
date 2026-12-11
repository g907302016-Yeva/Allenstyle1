# Allenstyle1 — 纸媒拼贴 × 8 方向俯拍相机 × 混合媒介纪录短视频 Agent Skill

一套基于 **Remotion** 的竖屏（9:16）人物传记 / 商业故事 / 历史纪录短视频工业化 Agent Skill。

沉淀自真实多轮短片实战迭代（V1 → V8），将**复古杂志纸媒档案美学**、**真实 8 方向多平面俯拍微距运镜**、**三层光学景深入镜（近旁虚化抽焦 / 远方缓推 / 中景八向）**、**人物颈部微晃骨骼动画**、**>=20% 无水印实拍视频混合媒介**、**相邻固定锚定连续舞台（零跨幕复用）**与**6 道独立分身盲审质检门（Gate 1–6）**完整封装为可直接复用的规范、组件库与自动化脚本。

---

## 效果预览（V8 实片直出）

> 以下动图与 24 帧总览均直接截取自本 Skill 完整跑通 **V8 流程与 Gate 6 终审签收（四项硬指标均分 9.38/10）** 的实片案例（9:16 竖屏 · 97 秒全流程代码生成 + 实拍融合）：

<table>
  <tr>
    <td align="center" width="33%">
      <img src="./assets/preview-01-hook-pan.gif" alt="三层光学入镜与对角俯拍平移" width="270" /><br />
      <b>① 三层光学入镜 × 对角俯拍 × 颈部微晃</b><br />
      <sub>左前景角标镜头旁虚化抽焦掠入、远景 G.O.A.T 缓推、主角入焦 → 对角俯拍切 1978 落选红章</sub>
    </td>
    <td align="center" width="33%">
      <img src="./assets/preview-02-pinned-anchor.gif" alt="固定锚定连续舞台与前景虚化升起" width="270" /><br />
      <b>② 固定锚定连续舞台 × 前景虚化升起</b><br />
      <sub>同一双黑红球鞋始终在场居中放大（零消失重现），人物左出、追鞋人群从底边近镜虚化抽焦升起</sub>
    </td>
    <td align="center" width="33%">
      <img src="./assets/preview-03-mixed-media.gif" alt="8 方向俯拍与 35mm 实拍抽焦融合" width="270" /><br />
      <b>③ 8 方向俯拍 × 35mm 实拍 × 钻戒抽焦</b><br />
      <sub>98 突破 → 写实玻璃篮板虚化抽焦入镜 + 35mm 穿网窗 → 三枚总冠军钻戒从镜头旁抽焦环绕</sub>
    </td>
  </tr>
</table>

### 全片 24 帧节奏、色板与混合媒介总览

<p align="center">
  <img src="./assets/preview-storyboard-24.jpg" alt="全片 24 帧视觉与节奏总览" width="960" />
</p>

---

## 核心特性（V8 终版八大铁律）

1. **零 AI 味真人口播 + 逗号级拆镜（8–14 字法则）**
   - 告别“一句号一画面”的 PPT 感；按逗号与子意群驱动画面推进，所有抽象概念（“卖疯 / 6 冠 / 遭遇瓶颈 / 罚款禁令 / 带病作战”）强制翻译为可触摸的纸媒与物理动效意象。
2. **严禁 `< 0.5s` 独立闪镜**
   - 严格按 `cleanHold = raw - panIn - panOut >= 1.0s` 校验所有独立子镜头；短过渡合并入相邻主舞台，合并舞台内强制执行**错峰两拍**防止新旧元素叠字撞车。
3. **零跨幕非相邻复用 + 相邻固定在场不消失**
   - 跨非相邻场景零素材复用；若同一核心人物或道具在相邻两幕/两节拍延续，**绝不消失再重现**，直接固定在共享舞台内平滑移位放大，仅让四周背景、报纸和其他元素随镜头移动。
4. **全 8 方向多平面俯拍相机 + 四层独立速度差**
   - 支持正交四向 + 四对角全 8 方向俯拍漫游；内置“焦平面刚体位移 + 归一化 `±340px` 宏观景深偏移”防穿模公式与 62% 超宽软羽化遮罩，彻底消除硬直角边角与字幕遮挡。
5. **三层光学入镜法则（近快远慢分层视差）**
   - **近景层（最快 14f）**：从左右镜头旁边超大强虚化迅猛抽焦入镜（`blur 14px → 0`，`scale 1.36 → 1.00`）；
   - **最底层（最慢 28f）**：仿佛从深处远方由小到大、微虚化缓缓推进镜头（`scale 0.72 → 1.00`）；
   - **中景焦平面（中速 20f）**：自由选择 8 个方向之一顺滑入镜。
6. **全员静止头部独立微晃**
   - 内置 `rig_head_split.py` 自动扫描颈部最窄收口并生成带重叠羽化带的 `head + body` 双层骨骼，让静止立绘自然呼吸微晃、绝不裂缝。
7. **>=20% 无水印真实网上视频混合融合**
   - 优先选用无水印免费实拍素材（尽量不依赖 AI 生成视频），内置 **Mode A（四边椭圆羽化氛围底幕）** 与 **Mode B（16mm/35mm 齿孔胶带放映窗）** 两种无缝纸媒融合组件。
8. **6 道独立分身盲审门（Gate 1–6）**
   - 文案 → 分镜 → 素材深底棋盘格盲审 → 预渲染动静双审 → 终版全片音画盲审，四条硬指标全部 `>= 8.5/10` 且零硬伤方可放行。

---

## 目录结构

```text
Allenstyle1/
├── SKILL.md                                  # Agent 技能主入口（触发条件、七大铁律与六阶段流水线）
├── README.md
├── LICENSE                                   # MIT License
├── assets/                                   # GitHub README 效果预览动图（GIF）与 24 帧总览图
├── references/
│   ├── 01-editorial-aesthetics-and-script.md # 真人感文案、逗号拆镜、抽象具象化词典与版式安全区
│   ├── 02-camera-motion-and-continuity.md    # 8 方向俯拍数学模型、四层速度差、固定锚定与错峰两拍
│   ├── 03-mixed-media-and-assets.md          # >=20% 实拍视频转码融合、零复用与写实+纯净玻璃混合法
│   └── 04-qa-gates-and-pitfalls.md           # Gate 1–6 盲审打分卡 + V1→V7 12 大实战踩坑根治表
├── scripts/
│   ├── cutout.swift                          # macOS Apple Vision 高精度透明抠图工具
│   ├── rig_head_split.py                     # 颈部自动测算 + 羽化头身拆分 + characterRigs.json 更新
│   └── audit_v7.py                           # 一键静态审计：跨幕复用检查 + 实拍视频占比 (>=20%) 检查
└── template/
    └── src/components/
        ├── CameraPanContext.tsx              # 8 方向多平面俯拍相机引擎
        ├── CollageKit.tsx                    # 全套拼贴、骨骼人物与实拍混合媒介组件库
        ├── DesignSystem.tsx                  # 杂志色板、底部防切字幕护盾、孤字平衡折行器、胶片颗粒
        ├── useBeatTiming.ts                  # Whisper 字级时间戳关键词对齐钩子
        └── characterRigs.json                # 骨骼配置初始化模板
```

---

## 安装与使用

### 1. 在 Antigravity / Claude Code / 支持 Agent Skills 的工具中安装

```bash
# Antigravity 全局技能目录
git clone https://github.com/g907302016-Yeva/Allenstyle1.git \
  ~/.gemini/config/skills/Allenstyle1

# 或安装到项目工作区 .agents/skills/
git clone https://github.com/g907302016-Yeva/Allenstyle1.git \
  .agents/skills/Allenstyle1
```

### 2. 直接在对话中触发

安装后，在对话中直接提出需求即可自动唤醒本技能：
- 「用 Allenstyle1 风格，做一个关于【某人物/商业故事】的竖屏纪录短视频」
- 「按 Allenstyle1 技能的标准，帮我把这段生平故事做成带实拍视频、8 方向俯拍转场和分身质检的 Remotion 短片」

### 3. 常用脚本示例

```bash
# 1) macOS Vision 高精度透明抠图
swift scripts/cutout.swift input.jpg public/assets/cutouts/cut_hero.png instance

# 2) 自动测算颈部枢轴、拆分头身骨骼并更新 characterRigs.json
python3 scripts/rig_head_split.py \
  --input public/assets/cutouts/cut_hero.png \
  --rigs-dir public/assets/rigs_v4 \
  --json src/components/characterRigs.json

# 3) 静态审计跨幕素材复用与实拍视频时长占比（>=20%）
python3 scripts/audit_v7.py /path/to/your-remotion-project
```

---

## 环境要求

- **视频合成引擎**：Node.js 20+、`remotion`（支持 `<OffthreadVideo>`）
- **音视频处理**：`ffmpeg` / `ffprobe`
- **辅助脚本**：Python 3.9+（`Pillow`、`numpy`）；`cutout.swift` 需 macOS 14+（Apple Vision Framework，非 macOS 平台可替换为 `rembg`）

## License

[MIT](./LICENSE)
