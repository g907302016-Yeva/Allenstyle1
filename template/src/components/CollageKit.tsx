import React from "react";
import { AbsoluteFill, Easing, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import {
  CameraPanProvider,
  CameraPanState,
  DepthLayer,
  EntranceTier,
  getBackdropRevealMask,
  getPanVector,
  PanDir,
  useCameraLayerTransform,
  useCameraPan,
  useLayeredEntrance,
} from "./CameraPanContext";
import characterRigsRaw from "./characterRigs.json";
import { CN_DISPLAY, CN_SANS, MONO, PALETTE, SERIF } from "./DesignSystem";

export { DepthLayer };
export type { EntranceTier, PanDir };

interface RigSpec {
  head: string;
  body: string;
  pivotX: number;
  pivotY: number;
  w: number;
  h: number;
}

const CHARACTER_RIGS = characterRigsRaw as Record<string, RigSpec>;

/**
 * 10fps 纸媒停格抽帧微晃工具（还原对标杂志剪纸定格灵魂）
 */
export function useStopMotionFrame(divisor = 3): number {
  const frame = useCurrentFrame();
  return Math.floor(frame / divisor) * divisor;
}

/**
 * 真实多平面俯拍相机子节拍平移（V5 引擎）：
 * 彻底抛弃整块矩形推入！将前后两幕分别注入 exiting / entering 俯拍相机状态，
 * 让 L1 底板超宽柔光羽化无缝衔接，L2 远景(0.68×) / L3 主角(1.08×) / L4 近景道具(1.72×) 按真实光学景深以不同速度飞掠过镜头！
 */
export const OverheadSubBeatPan: React.FC<{
  switchFrame: number;
  duration?: number;
  dir?: PanDir;
  before: React.ReactNode;
  after: React.ReactNode;
}> = ({ switchFrame, duration = 18, dir = "right", before, after }) => {
  const frame = useCurrentFrame();
  const half = Math.floor(duration / 2);
  const start = switchFrame - half;
  const end = start + duration;

  if (frame <= start) {
    return <AbsoluteFill>{before}</AbsoluteFill>;
  }
  if (frame >= end) {
    return <AbsoluteFill>{after}</AbsoluteFill>;
  }

  const p = interpolate(frame, [start, end], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  const velocity = Math.sin(p * Math.PI);

  // 全 8 方向相机移动基准向量 (1.0× 焦平面)
  const { dx, dy } = getPanVector(dir);

  const exitState: CameraPanState = {
    camX: -dx * p,
    camY: -dy * p,
    velocity,
    phase: "exiting",
    progress: p,
    dir,
  };
  const enterState: CameraPanState = {
    camX: dx * (1 - p),
    camY: dy * (1 - p),
    velocity,
    phase: "entering",
    progress: p,
    dir,
  };

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <CameraPanProvider state={exitState}>
        <AbsoluteFill>{before}</AbsoluteFill>
      </CameraPanProvider>
      <CameraPanProvider state={enterState}>
        <AbsoluteFill>{after}</AbsoluteFill>
      </CameraPanProvider>
    </AbsoluteFill>
  );
};

/**
 * 2.5D 光学深度速度差容器（V8 内置三层光学入镜）：
 * - depth <= 0.85 (底层/远景): 28 帧从远处缩放浮现推进 (0.72->1.00 + 轻空气虚化)
 * - 0.85 < depth < 1.35 (中景): 20 帧沿 8 方向之一滑入
 * - depth >= 1.35 (近景): 14 帧从镜头旁超大强虚化抽焦掠入 (1.24->1.00 + blur 14px->0)
 */
export const ParallaxLayer: React.FC<{
  startFrame?: number;
  driftX?: number;
  driftY?: number;
  scaleFrom?: number;
  scaleTo?: number;
  durationFrames?: number;
  depth?: number;
  zIndex?: number;
  entrance?: EntranceTier;
  enterDir?: PanDir;
  nearSide?: -1 | 1;
  origin?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({
  startFrame = 0,
  driftX = 0,
  driftY = 0,
  scaleFrom = 1.0,
  scaleTo = 1.05,
  durationFrames = 120,
  depth = 0.72,
  zIndex,
  entrance,
  enterDir,
  nearSide,
  origin = "50% 45%",
  style,
  children,
}) => {
  const frame = useCurrentFrame();
  const cam = useCameraLayerTransform(depth);
  const ent = useLayeredEntrance({
    depth,
    enterFrame: startFrame,
    tier: entrance,
    enterDir,
    nearSide: nearSide ?? (driftX < 0 ? 1 : -1),
    nearScale: 1.24,
    nearBlur: 13,
    farScale: 0.74,
  });
  const age = Math.max(0, frame - startFrame);
  const p = Math.min(1, age / Math.max(1, durationFrames));
  const tx = driftX * p + cam.tx + ent.tx;
  const ty = driftY * p + cam.ty + ent.ty;
  const sc = (scaleFrom + (scaleTo - scaleFrom) * p) * cam.scale * ent.scale;
  const totalBlur = cam.blur + ent.blur;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        zIndex,
        opacity: ent.opacity,
        transform: `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${sc.toFixed(4)})`,
        transformOrigin: origin,
        filter: totalBlur > 0.35 ? `blur(${totalBlur.toFixed(2)}px)` : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/**
 * 身份色板网点拼贴底板（L1 层 · 0.3× 独立缓慢漂移与缓推，让静态底纹也有俯拍呼吸流动感！）
 */
export type BackdropTheme = "obsidian" | "crimson" | "newsprint" | "uncBlue" | "bwTragedy" | "sepia";

const THEME_CFG: Record<
  BackdropTheme,
  { bg: string; dotColor: string; dotOpacity: number; vignette: string }
> = {
  obsidian: {
    bg: "radial-gradient(ellipse 85% 65% at 50% 38%, #221d14 0%, #101115 58%, #07080b 100%)",
    dotColor: "#D4A243",
    dotOpacity: 0.18,
    vignette: "rgba(0,0,0,0.48)",
  },
  crimson: {
    bg: "radial-gradient(ellipse 88% 68% at 50% 40%, #c81b2d 0%, #8f0e1c 56%, #45060d 100%)",
    dotColor: "#140406",
    dotOpacity: 0.24,
    vignette: "rgba(18,2,4,0.52)",
  },
  newsprint: {
    bg: "radial-gradient(circle at 50% 42%, #f4efe2 0%, #ebe2ce 66%, #d5c6a8 100%)",
    dotColor: "#756752",
    dotOpacity: 0.18,
    vignette: "rgba(72,54,28,0.34)",
  },
  uncBlue: {
    bg: "radial-gradient(ellipse 86% 66% at 50% 40%, #558cb3 0%, #315e82 56%, #183047 100%)",
    dotColor: "#0c1c2b",
    dotOpacity: 0.22,
    vignette: "rgba(8,18,28,0.50)",
  },
  bwTragedy: {
    bg: "radial-gradient(ellipse 85% 65% at 50% 40%, #2b2b2d 0%, #141416 60%, #09090a 100%)",
    dotColor: "#8a8a8e",
    dotOpacity: 0.14,
    vignette: "rgba(0,0,0,0.62)",
  },
  sepia: {
    bg: "radial-gradient(circle at 50% 42%, #e6dac2 0%, #d2c1a1 64%, #b39f7c 100%)",
    dotColor: "#5e4c34",
    dotOpacity: 0.20,
    vignette: "rgba(48,34,18,0.42)",
  },
};

export const HalftoneBackdrop: React.FC<{
  theme: BackdropTheme;
  patternId: string;
  driftDir?: 1 | -1;
  children?: React.ReactNode;
}> = ({ theme, patternId, driftDir = 1, children }) => {
  const frame = useCurrentFrame();
  const pan = useCameraPan();
  const cfg = THEME_CFG[theme];
  const revealMask = getBackdropRevealMask(pan);

  // L1 底层桌面网点：平时 0.3× 缓慢漂移，相机平移时以 0.35× 慢速掠过（离镜头最远！）+ 62% 超宽柔光羽化彻底消灭硬直矩形接缝！
  const bgDx = ((frame * 0.22 * driftDir) % 40) + pan.camX * 0.35;
  const bgDy = ((frame * 0.14) % 40) + pan.camY * 0.35;
  const bgScale = (1.03 + Math.min(0.04, frame * 0.00022)) * (1 - pan.velocity * 0.02);

  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      {/* L1 专属无缝桌面底板（仅 L1 施加宽羽化过渡遮罩，L2/L3/L4 子元素全透明度自由飞掠其上！） */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: cfg.bg,
          WebkitMaskImage: revealMask,
          maskImage: revealMask,
          overflow: "hidden",
          pointerEvents: "none",
        }}
      >
        <svg
          width="170%"
          height="170%"
          style={{
            position: "absolute",
            left: "-35%",
            top: "-35%",
            opacity: cfg.dotOpacity,
            transform: `translate(${bgDx.toFixed(1)}px, ${bgDy.toFixed(1)}px) scale(${bgScale.toFixed(4)})`,
            pointerEvents: "none",
          }}
        >
          <defs>
            <pattern
              id={patternId}
              width="10"
              height="10"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(24)"
            >
              <circle cx="5" cy="5" r="1.55" fill={cfg.dotColor} />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${patternId})`} />
        </svg>
        <div
          style={{
            position: "absolute",
            inset: 0,
            boxShadow: `inset 0 0 150px ${cfg.vignette}`,
            pointerEvents: "none",
          }}
        />
      </div>
      {children}
    </AbsoluteFill>
  );
};

/**
 * 透明抠像主角乔丹锚定组件（L3 层 · 1.0× 速度差 + 全人物独立颈部枢轴头部微晃！）：
 * 1. 自动匹配 characterRigs.json 中的 body + head 独立图层，让全片所有出场人物头部都有有机自然微晃！
 * 2. 内置持续缓慢放大（zoomFrom -> zoomTo）+ 独立缓慢平移漂移（driftX / driftY），静止停顿时依然极具 2.5D 立体纵深流动感！
 */
export const HeroCutout: React.FC<{
  asset: string;
  width: number;
  left?: number | string;
  top: number;
  marginLeft?: number;
  zIndex?: number;
  fadeBottom?: boolean;
  fadeStartPct?: number;
  fadeEndPct?: number;
  grayscale?: boolean;
  headAmpDeg?: number;
  swayDeg?: number;
  enterFrame?: number;
  enterDir?: PanDir;
  entrance?: EntranceTier;
  scale?: number;
  rotateDeg?: number;
  driftX?: number;
  driftY?: number;
  zoomRate?: number;
  depth?: number;
  phaseOffset?: number;
  style?: React.CSSProperties;
}> = ({
  asset,
  width,
  left = "50%",
  top,
  marginLeft,
  zIndex = 24,
  fadeBottom = true,
  fadeStartPct = 66,
  fadeEndPct = 97,
  grayscale = false,
  headAmpDeg = 2.6,
  swayDeg = 0.55,
  enterFrame = 0,
  enterDir = "down",
  entrance = "mid",
  scale = 1,
  rotateDeg = 0,
  driftX = 14,
  driftY = -18,
  zoomRate = 0.065,
  depth = 1.08,
  phaseOffset = 0,
  style,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cam = useCameraLayerTransform(depth);
  const ent = useLayeredEntrance({
    depth,
    enterFrame,
    tier: entrance,
    enterDir,
    midDist: 235,
  });
  const age = Math.max(0, frame - enterFrame);
  const t = frame / fps;
  // L3 主角：中景 8 方向自由入镜 + 持续缓推放大 + 缓慢平移 + 相机焦平面 1.08× 丝滑位移！
  const moveP = Math.min(1.25, age / 115);
  const slowZoom = (1 + zoomRate * moveP) * cam.scale * ent.scale;
  const slowX = driftX * moveP + cam.tx + ent.tx;
  const slowY = driftY * moveP + cam.ty + ent.ty;

  // 躯干极轻微呼吸与整体微晃
  const bodySway = Math.sin(t * 1.35 + phaseOffset) * swayDeg;
  const breathe = 1 + Math.sin(t * 1.6 + phaseOffset) * 0.007;

  // 头部绕精准颈部枢轴独立有机微晃 + 细微点头
  const headRot =
    Math.sin(t * 2.05 + phaseOffset) * headAmpDeg +
    Math.sin(t * 3.55 + phaseOffset * 1.3) * (headAmpDeg * 0.28);
  const headNodY = Math.sin(t * 2.4 + phaseOffset) * (width * 0.0035);

  const ml = marginLeft !== undefined ? marginLeft : -width / 2;
  const maskStr = fadeBottom
    ? `linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) ${fadeStartPct}%, rgba(0,0,0,0) ${fadeEndPct}%)`
    : undefined;
  const totalBlur = cam.blur + ent.blur;
  const blurStr = totalBlur > 0.35 ? ` blur(${totalBlur.toFixed(2)}px)` : "";
  const imgFilter = `${grayscale ? "grayscale(100%) contrast(1.16)" : "contrast(1.06)"} drop-shadow(0 22px 38px rgba(0,0,0,0.56))${blurStr}`;

  const rig = CHARACTER_RIGS[asset];
  const height = rig ? width * (rig.h / rig.w) : undefined;

  return (
    <div
      style={{
        position: "absolute",
        left,
        top,
        marginLeft: ml,
        width,
        height,
        zIndex,
        pointerEvents: "none",
        transform: `translate(${slowX.toFixed(2)}px, ${slowY.toFixed(2)}px) rotate(${(
          rotateDeg + bodySway
        ).toFixed(2)}deg) scale(${(scale * slowZoom).toFixed(4)})`,
        transformOrigin: "50% 82%",
        opacity: ent.opacity,
        WebkitMaskImage: maskStr,
        maskImage: maskStr,
        ...style,
      }}
    >
      {rig ? (
        <div style={{ position: "relative", width: "100%", height: "100%", filter: imgFilter }}>
          <Img
            src={staticFile(rig.body)}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "fill",
              transform: `scale(${breathe.toFixed(4)})`,
              transformOrigin: "50% 75%",
            }}
          />
          <Img
            src={staticFile(rig.head)}
            style={{
              position: "absolute",
              inset: 0,
              width: "100%",
              height: "100%",
              objectFit: "fill",
              transform: `translateY(${headNodY.toFixed(2)}px) rotate(${headRot.toFixed(2)}deg)`,
              transformOrigin: `${rig.pivotX}% ${rig.pivotY}%`,
            }}
          />
        </div>
      ) : (
        <Img
          src={staticFile(`assets/cutouts/${asset}`)}
          style={{ width: "100%", height: "auto", display: "block", filter: imgFilter }}
        />
      )}
    </div>
  );
};

/**
 * 透明抠像具象小道具组件（L4 前景层 · 1.5× 更快独立视差速度差 + 缓慢放大 + 10fps 纸媒微晃！）
 */
export const CutoutProp: React.FC<{
  asset: string;
  width: number;
  x: number;
  y: number;
  enterFrame?: number;
  exitFrame?: number;
  enterDir?: PanDir;
  entrance?: EntranceTier;
  nearSide?: -1 | 1;
  fromX?: number;
  fromY?: number;
  exitX?: number;
  exitY?: number;
  driftX?: number;
  driftY?: number;
  zoomRate?: number;
  depth?: number;
  rotateDeg?: number;
  wiggleDeg?: number;
  zIndex?: number;
  opacity?: number;
  flipX?: boolean;
  style?: React.CSSProperties;
}> = ({
  asset,
  width,
  x,
  y,
  enterFrame = 0,
  exitFrame,
  enterDir,
  entrance,
  nearSide,
  exitX = 0,
  exitY = -120,
  driftX = -26,
  driftY = -22,
  zoomRate = 0.085,
  depth = 1.72,
  rotateDeg = 0,
  wiggleDeg = 1.5,
  zIndex = 36,
  opacity = 1,
  flipX = false,
  style,
}) => {
  const frame = useCurrentFrame();
  const stopF = useStopMotionFrame(3);
  const { fps } = useVideoConfig();
  const cam = useCameraLayerTransform(depth);
  const autoSide: -1 | 1 = nearSide ?? (x + width / 2 < 540 ? -1 : 1);
  const ent = useLayeredEntrance({
    depth,
    enterFrame,
    tier: entrance,
    enterDir: enterDir ?? (autoSide < 0 ? "down-left" : "up-right"),
    nearSide: autoSide,
    nearScale: 1.4,
    nearBlur: 15,
    midDist: 230,
  });

  if (frame < enterFrame) return null;
  const age = frame - enterFrame;

  let outP = 0;
  if (exitFrame !== undefined && frame >= exitFrame) {
    outP = interpolate(frame, [exitFrame, exitFrame + 9], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    if (outP >= 1) return null;
  }

  // 近景道具：14f 镜头旁虚化抽焦掠入；中景道具：20f 自由 8 方向入镜；全员保持近快远慢视差！
  const moveP = Math.min(1.2, age / 100);
  const dx = ent.tx + driftX * moveP + interpolate(outP, [0, 1], [0, exitX]) + cam.tx;
  const dy = ent.ty + driftY * moveP + interpolate(outP, [0, 1], [0, exitY]) + cam.ty;
  const wig = Math.sin((stopF / fps) * 4.0 + x * 0.03) * wiggleDeg;
  const sc = ent.scale * (1 + zoomRate * moveP) * interpolate(outP, [0, 1], [1, 0.82]) * cam.scale;
  const totalBlur = cam.blur + ent.blur;

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width,
        zIndex,
        pointerEvents: "none",
        opacity: opacity * ent.opacity * (1 - outP),
        transform: `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px) rotate(${(rotateDeg + wig).toFixed(2)}deg) scale(${
          flipX ? -sc : sc
        }, ${sc})`,
        filter: totalBlur > 0.35 ? `blur(${totalBlur.toFixed(2)}px)` : undefined,
        ...style,
      }}
    >
      <Img
        src={staticFile(`assets/cutouts/${asset}`)}
        style={{
          width: "100%",
          height: "auto",
          display: "block",
          filter: "drop-shadow(0 16px 28px rgba(0,0,0,0.52))",
        }}
      />
    </div>
  );
};

/**
 * 复古锯齿撕边报纸剪报条（L2/L4 层：内置 0.65× 反向缓慢视差位移与轻度缩放！）
 */
const TORN_CLIP =
  "polygon(0% 5%, 4% 1%, 9% 6%, 14% 2%, 20% 5%, 26% 1%, 32% 6%, 39% 2%, 45% 5%, 52% 1%, 59% 6%, 66% 2%, 72% 5%, 79% 1%, 86% 6%, 93% 2%, 100% 5%, 100% 95%, 94% 99%, 88% 94%, 81% 99%, 74% 95%, 67% 99%, 60% 94%, 53% 99%, 46% 95%, 38% 99%, 31% 94%, 24% 99%, 17% 95%, 10% 99%, 4% 94%, 0% 97%)";

export const TornNewsStrip: React.FC<{
  headline: string;
  subline?: string;
  tag?: string;
  x?: number;
  y: number;
  width?: number;
  rotateDeg?: number;
  enterFrame?: number;
  exitFrame?: number;
  enterDir?: PanDir;
  entrance?: EntranceTier;
  nearSide?: -1 | 1;
  driftX?: number;
  driftY?: number;
  depth?: number;
  dark?: boolean;
  accent?: string;
  zIndex?: number;
}> = ({
  headline,
  subline,
  tag,
  x = 64,
  y,
  width = 952,
  rotateDeg = -1.5,
  enterFrame = 0,
  exitFrame,
  enterDir,
  entrance,
  nearSide,
  driftX = 16,
  driftY = -8,
  depth = 1.48,
  dark = false,
  accent = PALETTE.crimson,
  zIndex = 32,
}) => {
  const frame = useCurrentFrame();
  const cam = useCameraLayerTransform(depth);
  const autoSide: -1 | 1 = nearSide ?? (x + width / 2 > 560 ? 1 : driftX >= 0 ? -1 : 1);
  const ent = useLayeredEntrance({
    depth,
    enterFrame,
    tier: entrance,
    enterDir: enterDir ?? (autoSide < 0 ? "left" : "right"),
    nearSide: autoSide,
    nearScale: 1.18,
    nearBlur: 12,
  });
  if (frame < enterFrame) return null;
  const age = frame - enterFrame;
  let outP = 0;
  if (exitFrame !== undefined && frame >= exitFrame) {
    outP = interpolate(frame, [exitFrame, exitFrame + 8], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
    if (outP >= 1) return null;
  }
  const moveP = Math.min(1.2, age / 120);
  const totalBlur = cam.blur + ent.blur;

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width,
        zIndex,
        filter: `drop-shadow(0 16px 30px rgba(0,0,0,0.48))${totalBlur > 0.35 ? ` blur(${totalBlur.toFixed(2)}px)` : ""}`,
        transform: `translate(${(ent.tx + driftX * moveP + cam.tx).toFixed(2)}px, ${(
          ent.ty +
          driftY * moveP -
          outP * 80 +
          cam.ty
        ).toFixed(2)}px) rotate(${rotateDeg}deg) scale(${(
          ent.scale *
          (1 + 0.035 * moveP) *
          cam.scale
        ).toFixed(4)})`,
        opacity: ent.opacity * (1 - outP),
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          clipPath: TORN_CLIP,
          backgroundColor: dark ? "#16171c" : PALETTE.newsprint,
          borderTop: `4px solid ${accent}`,
          padding: "24px 34px 26px",
        }}
      >
        {tag && (
          <div
            style={{
              fontFamily: MONO,
              fontSize: 18,
              fontWeight: 800,
              letterSpacing: "0.18em",
              color: accent,
              marginBottom: 6,
            }}
          >
            {tag}
          </div>
        )}
        <div
          style={{
            fontFamily: SERIF,
            fontWeight: 900,
            fontSize: 42,
            lineHeight: 1.12,
            letterSpacing: "0.04em",
            color: dark ? PALETTE.offWhite : PALETTE.ink,
          }}
        >
          {headline}
        </div>
        {subline && (
          <div
            style={{
              marginTop: 6,
              fontFamily: MONO,
              fontSize: 20,
              fontWeight: 700,
              letterSpacing: "0.1em",
              color: dark ? "rgba(245,242,235,0.68)" : "rgba(22,21,19,0.64)",
            }}
          >
            {subline}
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * 复古报刊头版卡片（L2 远景层：自带 0.6× 独立缓慢视差移动与微缩微放，杜绝静止贴纸！）
 */
export const NewspaperFrontPage: React.FC<{
  paperName: string;
  dateStr: string;
  headline: string;
  subhead?: string;
  x: number;
  y: number;
  width: number;
  rotateDeg?: number;
  enterFrame?: number;
  enterDir?: PanDir;
  entrance?: EntranceTier;
  nearSide?: -1 | 1;
  driftX?: number;
  driftY?: number;
  depth?: number;
  accent?: string;
  zIndex?: number;
  opacity?: number;
}> = ({
  paperName,
  dateStr,
  headline,
  subhead,
  x,
  y,
  width,
  rotateDeg = -2,
  enterFrame = 0,
  enterDir,
  entrance,
  nearSide,
  driftX = -18,
  driftY = 10,
  depth = 0.76,
  accent = PALETTE.crimson,
  zIndex = 20,
  opacity = 1,
}) => {
  const frame = useCurrentFrame();
  const cam = useCameraLayerTransform(depth);
  const autoSide: -1 | 1 = nearSide ?? (x + width / 2 < 540 ? -1 : 1);
  // depth === 0 表示已处于外层容器内，默认不重复叠加入镜（除非显式指定 entrance）
  const effectiveTier: EntranceTier | undefined = entrance ?? (depth === 0 ? "none" : undefined);
  const ent = useLayeredEntrance({
    depth: depth === 0 ? 1.0 : depth,
    enterFrame,
    tier: effectiveTier,
    enterDir: enterDir ?? (autoSide < 0 ? "up-left" : "up-right"),
    nearSide: autoSide,
    nearScale: 1.28,
    nearBlur: 13,
    farScale: 0.72,
  });
  if (frame < enterFrame) return null;
  const age = frame - enterFrame;
  const moveP = Math.min(1.2, age / 120);
  const totalBlur = cam.blur + ent.blur;

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width,
        zIndex,
        opacity: opacity * ent.opacity,
        transform: `translate(${(ent.tx + driftX * moveP + cam.tx).toFixed(2)}px, ${(
          ent.ty +
          driftY * moveP +
          cam.ty
        ).toFixed(2)}px) rotate(${(rotateDeg + moveP * 0.8).toFixed(2)}deg) scale(${(
          ent.scale *
          (1 + 0.045 * moveP) *
          cam.scale
        ).toFixed(4)})`,
        filter: `drop-shadow(0 18px 34px rgba(0,0,0,0.52))${totalBlur > 0.35 ? ` blur(${totalBlur.toFixed(2)}px)` : ""}`,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          backgroundColor: "#efe7d5",
          border: "2px solid rgba(22,21,19,0.34)",
          padding: "16px 22px 20px",
          clipPath: TORN_CLIP,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: "3px double #161513",
            paddingBottom: 6,
            fontFamily: SERIF,
            fontWeight: 900,
            fontSize: 18,
            color: PALETTE.ink,
            letterSpacing: "0.08em",
          }}
        >
          <span>{paperName}</span>
          <span style={{ fontFamily: MONO, fontSize: 15, color: accent }}>{dateStr}</span>
        </div>
        <div
          style={{
            marginTop: 10,
            fontFamily: CN_DISPLAY,
            fontWeight: 900,
            fontSize: width > 560 ? 50 : 34,
            lineHeight: 1.05,
            color: PALETTE.ink,
            letterSpacing: "0.02em",
            textAlign: "center",
          }}
        >
          {headline}
        </div>
        {subhead && (
          <div
            style={{
              marginTop: 8,
              borderTop: "1px solid rgba(22,21,19,0.28)",
              paddingTop: 6,
              fontFamily: CN_SANS,
              fontWeight: 700,
              fontSize: 20,
              color: accent,
              textAlign: "center",
            }}
          >
            {subhead}
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * 复古玻璃水银温度计（用于 #33 8B-1 高烧 39.5°C 抖动报警！）
 */
export const MercuryThermometer: React.FC<{
  progress: number;
  x: number;
  y: number;
  shakePx?: number;
  zIndex?: number;
}> = ({ progress, x, y, shakePx = 0, zIndex = 42 }) => {
  const fillH = interpolate(progress, [0, 1], [30, 315], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const temp = interpolate(progress, [0, 1], [36.8, 39.5], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <div
      style={{
        position: "absolute",
        left: x + shakePx,
        top: y,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        zIndex,
        filter: "drop-shadow(0 16px 28px rgba(0,0,0,0.62))",
      }}
    >
      <div
        style={{
          backgroundColor: PALETTE.crimson,
          color: "#fff",
          fontFamily: MONO,
          fontWeight: 900,
          fontSize: 34,
          padding: "6px 16px",
          marginBottom: 14,
          border: `2px solid ${PALETTE.gold}`,
        }}
      >
        {temp.toFixed(1)}°C
      </div>
      <svg width="96" height="440" viewBox="0 0 96 440">
        <rect
          x="26"
          y="10"
          width="44"
          height="350"
          rx="22"
          fill="rgba(245,242,235,0.92)"
          stroke="#161513"
          strokeWidth="5"
        />
        <circle cx="48" cy="388" r="36" fill="rgba(245,242,235,0.95)" stroke="#161513" strokeWidth="5" />
        <rect x="38" y={355 - fillH} width="20" height={fillH + 22} rx="10" fill="#d6182a" />
        <circle cx="48" cy="388" r="24" fill="#d6182a" />
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <line
            key={i}
            x1="56"
            x2={i % 2 === 0 ? "68" : "63"}
            y1={50 + i * 35}
            y2={50 + i * 35}
            stroke="#161513"
            strokeWidth={i % 2 === 0 ? "3" : "2"}
          />
        ))}
        <rect x="33" y="24" width="6" height="315" rx="3" fill="rgba(255,255,255,0.55)" />
      </svg>
    </div>
  );
};

/**
 * 复古黄铜门栓锁芯（用于 #06 2C 回家锁上门咔哒落锁！）
 */
export const BrassDoorLock: React.FC<{ lockedProgress: number; x: number; y: number }> = ({
  lockedProgress,
  x,
  y,
}) => {
  const rot = interpolate(lockedProgress, [0, 1], [0, 90], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        zIndex: 45,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        filter: "drop-shadow(0 18px 34px rgba(0,0,0,0.72))",
      }}
    >
      <svg width="210" height="210" viewBox="0 0 210 210">
        <circle cx="105" cy="105" r="92" fill="url(#brassGrad)" stroke="#2c2112" strokeWidth="8" />
        <circle cx="105" cy="105" r="72" fill="#2c2214" stroke="#d4a243" strokeWidth="3" />
        <g transform={`rotate(${rot} 105 105)`}>
          <rect x="91" y="42" width="28" height="126" rx="14" fill="url(#brassGrad)" stroke="#1e160a" strokeWidth="4" />
          <circle cx="105" cy="105" r="14" fill="#3a2a14" />
        </g>
        <defs>
          <linearGradient id="brassGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f0cb78" />
            <stop offset="50%" stopColor="#b8842e" />
            <stop offset="100%" stopColor="#6c4914" />
          </linearGradient>
        </defs>
      </svg>
      <div
        style={{
          marginTop: 14,
          backgroundColor: lockedProgress > 0.7 ? PALETTE.crimson : "rgba(22,21,19,0.75)",
          color: PALETTE.offWhite,
          fontFamily: MONO,
          fontWeight: 900,
          fontSize: 24,
          letterSpacing: "0.24em",
          padding: "6px 20px",
          border: "1px solid rgba(212,162,67,0.5)",
        }}
      >
        {lockedProgress > 0.7 ? "LOCKED" : "CLOSING"}
      </div>
    </div>
  );
};

/**
 * 复古双铃闹钟（用于 #07 2D 05:30 AM 天不亮拍球！）
 */
export const VintageAlarmClock: React.FC<{ ringFrame: number; x: number; y: number }> = ({
  ringFrame,
  x,
  y,
}) => {
  const frame = useCurrentFrame();
  const ringing = frame >= ringFrame && frame < ringFrame + 28;
  const wig = ringing ? Math.sin(frame * 2.8) * 7 : 0;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        zIndex: 42,
        transform: `rotate(${wig}deg)`,
        filter: "drop-shadow(0 16px 26px rgba(0,0,0,0.6))",
      }}
    >
      <svg width="210" height="210" viewBox="0 0 210 210">
        <path d="M36 68 A34 34 0 0 1 82 32 Z" fill="#d4a243" stroke="#161513" strokeWidth="5" />
        <path d="M174 68 A34 34 0 0 0 128 32 Z" fill="#d4a243" stroke="#161513" strokeWidth="5" />
        <line x1="105" y1="36" x2="105" y2="54" stroke="#161513" strokeWidth="6" />
        <circle cx="105" cy="30" r="9" fill="#d4a243" stroke="#161513" strokeWidth="4" />
        <circle cx="105" cy="116" r="74" fill="#efe8d8" stroke="#161513" strokeWidth="8" />
        <circle cx="105" cy="116" r="64" fill="none" stroke="#b81224" strokeWidth="2.5" />
        <line x1="105" y1="116" x2="118" y2="152" stroke="#161513" strokeWidth="7" strokeLinecap="round" />
        <line x1="105" y1="116" x2="105" y2="168" stroke="#b81224" strokeWidth="5" strokeLinecap="round" />
        <circle cx="105" cy="116" r="7" fill="#161513" />
      </svg>
    </div>
  );
};

/**
 * 实拍视频电影氛围底幕层（Mode A · 融入 L1/L2 背景舞台）：
 * 使用 Remotion <OffthreadVideo> 确保云端 Linux / 本地 100% 逐帧精准解码不丢帧；
 * 自动参与 8 方向多平面俯拍视差，底部柔化渐隐至安全区，与拼贴纸媒色调天衣无缝！
 */
export const VideoBackdropLayer: React.FC<{
  asset: string;
  startFrame?: number;
  depth?: number;
  opacity?: number;
  zIndex?: number;
  filter?: string;
  mixBlendMode?: React.CSSProperties["mixBlendMode"];
  top?: number;
  height?: number;
  fadeBottomPct?: number;
}> = ({
  asset,
  startFrame = 0,
  depth = 0.54,
  opacity = 0.56,
  zIndex = 7,
  filter = "contrast(1.16) saturate(0.85)",
  mixBlendMode = "normal",
  top = 0,
  height = 1480,
  fadeBottomPct = 56,
}) => {
  const frame = useCurrentFrame();
  const cam = useCameraLayerTransform(depth);
  const ent = useLayeredEntrance({
    depth,
    enterFrame: startFrame,
    tier: "far",
    farScale: 0.78,
  });
  const revealMask = getBackdropRevealMask(cam.pan);
  if (frame < startFrame) return null;

  const age = frame - startFrame;
  // 转场窗口期内平滑交叉淡出/淡入：退场前半段彻底归零，进场过半后柔光浮现，配合全四边椭圆径向羽化 100% 根除 90° 硬直角边角！
  const panFade =
    cam.pan.phase === "exiting"
      ? Math.max(0, 1 - cam.pan.progress * 2.4)
      : cam.pan.phase === "entering"
      ? Math.max(0, (cam.pan.progress - 0.35) / 0.65)
      : 1;
  const slowZoom = 1.03 + Math.min(0.06, age * 0.00045);
  const totalBlur = cam.blur + ent.blur;

  if (panFade <= 0.005) return null;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        zIndex,
        pointerEvents: "none",
        WebkitMaskImage: revealMask,
        maskImage: revealMask,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: -120,
          right: -120,
          top: top - 80,
          height: height + 160,
          opacity: opacity * ent.opacity * panFade,
          mixBlendMode,
          transform: `translate(${(cam.tx + ent.tx).toFixed(1)}px, ${(cam.ty + ent.ty).toFixed(1)}px) scale(${(
            slowZoom *
            cam.scale *
            ent.scale
          ).toFixed(4)})`,
          transformOrigin: "50% 45%",
          filter: `${filter}${totalBlur > 0.35 ? ` blur(${totalBlur.toFixed(2)}px)` : ""}`,
          WebkitMaskImage:
            "radial-gradient(ellipse 76% 64% at 50% 45%, rgba(0,0,0,1) 32%, rgba(0,0,0,0.68) 60%, rgba(0,0,0,0) 96%)",
          maskImage:
            "radial-gradient(ellipse 76% 64% at 50% 45%, rgba(0,0,0,1) 32%, rgba(0,0,0,0.68) 60%, rgba(0,0,0,0) 96%)",
        }}
      >
        <Sequence from={startFrame} layout="none">
          <OffthreadVideo
            src={staticFile(`assets/videos/${asset}`)}
            muted
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </Sequence>
      </div>
    </div>
  );
};

/**
 * 复古 16mm/35mm 胶片档案视频放映窗（Mode B · 纸媒贴角实拍画中画）：
 * 保留 16:9 原生电影黄金画幅，外框带真实胶片齿孔、半透明档案胶带角与年代胶片印章，
 * 自动参与 8 方向多平面俯拍相机视差（近快远慢），把实拍视频无缝揉进剪报美学！
 */
export const ArchivalFilmFrame: React.FC<{
  asset: string;
  tag: string;
  x: number;
  y: number;
  width: number;
  startFrame?: number;
  enterDir?: PanDir;
  entrance?: EntranceTier;
  nearSide?: -1 | 1;
  rotateDeg?: number;
  depth?: number;
  driftX?: number;
  driftY?: number;
  accent?: string;
  filter?: string;
  zIndex?: number;
}> = ({
  asset,
  tag,
  x,
  y,
  width,
  startFrame = 0,
  enterDir,
  entrance,
  nearSide,
  rotateDeg = -1.4,
  depth = 1.12,
  driftX = 14,
  driftY = -12,
  accent = PALETTE.gold,
  filter = "contrast(1.12) saturate(0.88)",
  zIndex = 26,
}) => {
  const frame = useCurrentFrame();
  const cam = useCameraLayerTransform(depth);
  const autoSide: -1 | 1 = nearSide ?? (x + width / 2 >= 540 ? 1 : -1);
  const ent = useLayeredEntrance({
    depth,
    enterFrame: startFrame,
    tier: entrance,
    enterDir: enterDir ?? (autoSide > 0 ? "up-right" : "up-left"),
    nearSide: autoSide,
    nearScale: 1.32,
    nearBlur: 14,
    midDist: 235,
  });
  if (frame < startFrame) return null;

  const age = frame - startFrame;
  const moveP = Math.min(1.2, age / 115);
  const videoH = Math.round((width - 28) * (9 / 16));
  const totalBlur = cam.blur + ent.blur;

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width,
        zIndex,
        pointerEvents: "none",
        opacity: ent.opacity,
        transform: `translate(${(ent.tx + driftX * moveP + cam.tx).toFixed(1)}px, ${(
          ent.ty +
          driftY * moveP +
          cam.ty
        ).toFixed(1)}px) rotate(${rotateDeg}deg) scale(${(
          ent.scale *
          (1 + 0.04 * moveP) *
          cam.scale
        ).toFixed(4)})`,
        filter: `drop-shadow(0 22px 42px rgba(0,0,0,0.68))${totalBlur > 0.35 ? ` blur(${totalBlur.toFixed(2)}px)` : ""}`,
      }}
    >
      {/* 胶片片基黑框 + 顶部/底部 16mm 齿孔装饰 */}
      <div
        style={{
          position: "relative",
          backgroundColor: "#141312",
          border: `2px solid rgba(212,162,67,0.45)`,
          padding: "14px 14px 12px",
        }}
      >
        {/* 左右半透明泛黄胶带角 */}
        <div
          style={{
            position: "absolute",
            left: -18,
            top: -12,
            width: 72,
            height: 22,
            backgroundColor: "rgba(225,204,162,0.72)",
            transform: "rotate(-22deg)",
            zIndex: 5,
          }}
        />
        <div
          style={{
            position: "absolute",
            right: -18,
            top: -12,
            width: 72,
            height: 22,
            backgroundColor: "rgba(225,204,162,0.72)",
            transform: "rotate(22deg)",
            zIndex: 5,
          }}
        />

        {/* 顶部齿孔条 + 胶片档案编号 */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 8,
            padding: "0 4px",
          }}
        >
          <div style={{ display: "flex", gap: 10 }}>
            {[0, 1, 2, 3, 4].map((i) => (
              <div
                key={i}
                style={{
                  width: 14,
                  height: 8,
                  borderRadius: 2,
                  backgroundColor: "rgba(245,242,235,0.22)",
                }}
              />
            ))}
          </div>
          <span
            style={{
              fontFamily: MONO,
              fontSize: 15,
              fontWeight: 800,
              letterSpacing: "0.18em",
              color: accent,
            }}
          >
            ● REC · {tag}
          </span>
        </div>

        {/* 16:9 原生高清实拍视频窗口 */}
        <div style={{ width: "100%", height: videoH, overflow: "hidden", position: "relative", backgroundColor: "#08080a" }}>
          <Sequence from={startFrame} layout="none">
            <OffthreadVideo
              src={staticFile(`assets/videos/${asset}`)}
              muted
              style={{ width: "100%", height: "100%", objectFit: "cover", filter }}
            />
          </Sequence>
          {/* 轻暗角与复古胶片扫描微线，让实拍画面融入档案风格 */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              boxShadow: "inset 0 0 42px rgba(0,0,0,0.48)",
              pointerEvents: "none",
            }}
          />
        </div>
      </div>
    </div>
  );
};

/** 向后兼容别名 */
export const HeroJordanCutout = HeroCutout;
