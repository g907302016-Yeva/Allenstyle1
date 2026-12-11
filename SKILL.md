---
name: Allenstyle1
description: >-
  Allenstyle1 纸媒拼贴 × 8 方向多平面俯拍相机 × 混合媒介（>=20% 实拍视频）人物传记/商业纪录竖屏短视频全套制作技能（基于 Remotion）。
  当用户说“用 Allenstyle1”、“按 Allenstyle1 风格做”，或要制作人物生平、商业故事、历史传奇、对比剖析类“杂志剪纸拼贴风 / Naomi Metzger 审美感 / 俯拍桌面档案风”短视频，
  要求零 AI 味文案、按逗号拆镜、抽象具象化、图层独立速度差、8 方向无缝俯拍转场、融合网上无水印实拍素材、零跨幕复用与每步独立分身质检时，优先加载本技能。
---

# Allenstyle1 — 纸媒拼贴多平面俯拍纪录短视频技能

本技能沉淀自多轮真实短片实战迭代（V1 → V8），将**复古纸媒档案美学**、**真实 8 方向多平面俯拍微距相机运镜**、**三层光学景深入镜（近旁虚化抽焦 / 远方缓推 / 中景八向）**、**人物颈部微晃骨骼动画**、**>=20% 无水印实拍视频混合媒介**与**6 道独立分身盲审质检门**打包为一套可复用、零硬伤的 Remotion 工业化生产方案。

> **核心创作原则**：绝不机械复制任何对标视频的镜头套路；只继承其底层视觉美学与视听动力学原理，一切分镜、道具、色板与镜头运动必须从当前人物/事件的真实叙事自然生长。

---

## 一、八条不可违背的制作铁律（V8 终版标准）

1. **文案真人感 + 按逗号/子意群拆镜（8–14 字法则）**
   - 严禁 AI 总结腔、翻译腔和鸡汤排比，必须像懂行的朋友面对面讲故事；
   - **禁止“一句号一画面”**：每遇到逗号且前后语义能构成独立画面（通常 **8–14 个汉字**），就必须触发视觉推进——要么切换独立子镜头，要么在**主角固定居中放大**的同一舞台内让周边元素按“说什么出现什么、说什么动什么”依次进出场；
   - **抽象语句必须具象化**（例：“球鞋直接卖疯” → 狂奔追鞋人群 + 鞋盒塔 + 报纸头版；“6 冠 6 FMVP” → 6 座金杯矩阵 + 6 张总决赛报头 + 6 颗点亮金星）。
2. **严禁 `< 0.5s` 的独立闪镜（合并或省略）**
   - 算上幕间 22 帧（0.73s）与幕内 18 帧（0.60s）的俯拍转场叠化窗后，**每个独立子镜头的纯停留时长（`cleanHold`）必须 >= 1.0s（原始窗口 >= 1.7s）**；
   - 任何原本 `< 0.5s` 的过渡词（如“四年后，”“整整 17 个月后，”）严禁单切独立镜头——必须**合并入相邻主舞台**（如顶部计分牌滚年条、或采用**错峰两拍**将旧报头上推停稳后再落入新主体）。
3. **零跨幕非相邻素材复用 + 相邻素材固定在场不消失**
   - 跨非相邻场景**零复用**图片/人物/核心道具（不要让同一张素材消失几秒后再凭空重现）；
   - 如果同一核心主体（主角人物或核心道具）在**相邻两个场景/子节拍**都需要出现，**绝不让它退场再重新进场**——必须把该素材提升到共享持久舞台层**固定在场平滑移位/缩放**，仅让四周背景、报纸和其他元素随镜头移出移入。
4. **全 8 方向多平面俯拍相机平移 + 四层独立速度差**
   - 少用硬切，转场必须模拟实体电影相机在巨幅档案桌面上方做**8 方向自由漫游俯拍平移**（正四向 + 四对角：`up / down / left / right / up-right / up-left / down-right / down-left`）；
   - 静态停留与转场瞬间均遵循四层光学景深速度差：**L1 桌面底板 (`0.35×`, 62% 宽羽化无缝衔接) / L2 远景大字报头 (`0.66×`) / L3 主角人物 (`1.08×`) / L4 近景道具报条 (`1.55×–1.78×`)**；
   - 转场采用“焦平面刚体位移 + 归一化 `±340px` 宏观视差偏移”，杜绝垂直/对角长距离平移导致道具穿模或暴露硬直角边角。
5. **三层光学入镜法则（严守“近快远慢”时间阶梯）**
   - 所有素材入镜严格按景深分为三种方式（已内置于 `CameraPanContext.tsx` 的 `useLayeredEntrance` 与 `CollageKit.tsx` 全部组件）：
     - **离镜头近的前景层（`near`，`depth >= 1.35` · 最快 14 帧）**：从左右镜头旁边超大强虚化迅猛抽焦入镜（`blur 14px → 0`，`scale 1.36 → 1.00`）；
     - **最底层的远景层（`far`，`depth <= 0.85` · 最慢 28 帧）**：仿佛从深处远方由小到大、微虚化缓缓推进镜头（`scale 0.72 → 1.00`，`blur 6.5px → 0`）；
     - **中间焦平面层（`mid`，`0.85 < depth < 1.35` · 中速 20 帧）**：自由沿 8 个方向之一顺滑入镜。
6. **人物生命力（全员独立颈部微晃）**
   - 画面中出现的**所有人物立绘**，即使处于静止陈述状态，也必须通过 `scripts/rig_head_split.py` 拆分带重叠羽化带的 `head` + `body` 双层，绕颈底枢轴做 ±1.6°–2.8° 复合正弦微晃 + 轻呼吸；
   - 单人特写场景适当放大上半身（并做柔和底部羽化融入暗角，杜绝硬切腰）。
7. **混合媒介：至少 20% 无水印真实网上视频素材**
   - 优先从免版税高清素材库（如 Mixkit / Pexels / Pixabay 等）检索**无水印、无无关人物正脸抢戏**的实拍片段（剪影、运球脚步、微距道具、球馆人海、慢镜入网等），**尽量不依赖 AI 生成视频**；
   - 实拍视频必须通过两种模式融入纸媒审美：**Mode A（`VideoBackdropLayer` 四边椭圆羽化氛围底幕）** 或 **Mode B（`ArchivalFilmFrame` 16mm/35mm 胶片齿孔+牛皮胶带画中画窗）**，并用 `ffmpeg` 统一转码为 30fps、`-g 15` 关键帧密集的静音小体积 H.264 供 `<OffthreadVideo>` 逐帧精准解码。
8. **每步独立分身质检（6 道 Gate 铁闸，不达标绝不进入下一步）**
   - 所有 Gate 均由**独立 `qa-director` 子分身**盲审打分，四项常驻硬指标（文案真人感 / 短视频节奏感 / 画面匹配与原创度 / 整体视觉统一与审美构图）须全部 **>= 8.5 / 10** 且零硬伤方可放行。

---

## 二、标准六阶段生产流水线（与 6 道质检门）

| 阶段 | 核心产出 | 必过质检门 | 详细手册 |
| :--- | :--- | :--- | :--- |
| **Stage 1：事实核查与文案** | `FACTS.md` + 真人口语旁白稿（按情绪 Beat 分段） | **Gate 1**：分身盲审文案真人感与短视频节奏 | [01-editorial-aesthetics-and-script.md](./references/01-editorial-aesthetics-and-script.md) |
| **Stage 2：配音母带与配乐** | 遵循 `voiceover-craft` 整段生成旁白 + 情绪分层 BGM + Whisper 字级 `timelineData.json` & `.srt` | 音频动态起伏、静音呼吸保留与字级时间轴校准 | 联动 `voiceover-craft` 技能 |
| **Stage 3：逗号级分镜与素材表** | 含 8 方向运镜图、固定锚定清单、`>=20%` 实拍视频位、全独占素材表的完整分镜 | **Gate 2 & Gate 3**：分身审分镜匹配度、零复用与原创度 | [02-camera-motion-and-continuity.md](./references/02-camera-motion-and-continuity.md) |
| **Stage 4：视觉素材采集、抠图与绑骨** | 透明 PNG 抠图（`scripts/cutout.swift`）+ 头身绑骨（`scripts/rig_head_split.py`）+ 实拍视频预处理 | **Gate 4**：深色棋盘格总览图分身盲审（查多指/乱码/白边/玻璃噪点） | [03-mixed-media-and-assets.md](./references/03-mixed-media-and-assets.md) |
| **Stage 5：Remotion 组装与静态审计** | 复制 `template/src/components/` 搭建工程，跑 `npx tsc --noEmit` + `scripts/audit_v7.py` + 本地渲染关键帧拼图与动态过渡短片 | **Gate 5**：分身看关键帧拼图 + **动态过渡短片**（严查错峰撞车/悬空漂移/压字幕） | [04-qa-gates-and-pitfalls.md](./references/04-qa-gates-and-pitfalls.md) |
| **Stage 6：云端/高清渲染与终审交付** | 提交云端（如 `gcp-cloud-render`）或本地高质量渲染终版 MP4 + 两版 9:16 封面；若成片 >100MB 需先无删帧转 720p 审片代理 | **Gate 6**：分身亲眼完整观看并试听全片 + 24 帧云端总览图签发 `PASS` | [04-qa-gates-and-pitfalls.md](./references/04-qa-gates-and-pitfalls.md) |

---

## 三、开箱即用的工具与核心引擎模板

### 1. Remotion 核心组件模板（直接复制到新项目 `src/components/`）
- [CameraPanContext.tsx](./template/src/components/CameraPanContext.tsx) — 全 8 方向多平面俯拍相机 + **V8 三层光学入镜引擎**（`useLayeredEntrance`、正交 + 四对角向量、归一化 `±340px` 景深偏移、62% 柔光羽化遮罩、可嵌套 `CameraPanProvider`）
- [CollageKit.tsx](./template/src/components/CollageKit.tsx) — 全套拼贴与混合媒介组件（`OverheadSubBeatPan`、`ParallaxLayer`、`HalftoneBackdrop`、`HeroCutout`、`CutoutProp`、`NewspaperFrontPage`、`TornNewsStrip`、`VideoBackdropLayer`、`ArchivalFilmFrame`）
- [DesignSystem.tsx](./template/src/components/DesignSystem.tsx) — 杂志级色板、`DocSubtitle`（内置视口固定底部暗底保护罩 `zIndex: 68` + 平衡中文双行防孤字折行器）、`EraHeader`、`DistressedPrintText`、`DocumentaryFilmGrain`
- [useBeatTiming.ts](./template/src/components/useBeatTiming.ts) — 基于 Whisper 字级时间戳的中文多字词组精准检索钩子

### 2. 自动化辅助脚本（`scripts/`）
- **macOS Apple Vision 精准抠图**：
  ```bash
  swift scripts/cutout.swift <input.jpg> <output.png> instance
  ```
- **人物颈部自动测算 + 羽化头身拆分 + 更新 `characterRigs.json`**：
  ```bash
  python3 scripts/rig_head_split.py \
    --input public/assets/cutouts/cut_hero.png \
    --rigs-dir public/assets/rigs_v4 \
    --json src/components/characterRigs.json
  ```
- **V7 静态质量审计（一键排查跨幕复用、实拍视频占比 >=20%、超短幕预警）**：
  ```bash
  python3 scripts/audit_v7.py /path/to/your-remotion-project
  ```

---

## 四、深入查阅（按需加载）

- 文案、逗号拆镜规律、抽象具象化词典与色板版式：[references/01-editorial-aesthetics-and-script.md](./references/01-editorial-aesthetics-and-script.md)
- 8 方向俯拍数学模型、固定锚定连续舞台与错峰两拍：[references/02-camera-motion-and-continuity.md](./references/02-camera-motion-and-continuity.md)
- 实拍视频检索转码、零复用策略与玻璃/人物精修法：[references/03-mixed-media-and-assets.md](./references/03-mixed-media-and-assets.md)
- 6 道分身质检门打分表与 12 大实战踩坑黑名单：[references/04-qa-gates-and-pitfalls.md](./references/04-qa-gates-and-pitfalls.md)
