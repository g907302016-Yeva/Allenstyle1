import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { getBackdropRevealMask, useCameraLayerTransform, useCameraPan } from "./CameraPanContext";

export const PALETTE = {
  obsidian: "#0C0D10",
  newsprint: "#EFE8D8",
  crimson: "#B81224",
  gold: "#D4A243",
  uncBlue: "#4A7B9D",
  ink: "#161513",
  offWhite: "#F5F2EB",
};

export const CN_SANS =
  "'PingFang SC', 'Noto Sans CJK SC', 'Hiragino Sans GB', 'Helvetica Neue', sans-serif";
export const CN_DISPLAY =
  "'PingFang SC', 'Noto Sans CJK SC', 'STHeiti', 'Impact', 'Arial Black', sans-serif";
export const MONO =
  "'SF Mono', 'Menlo', 'Liberation Mono', 'DejaVu Sans Mono', monospace";
export const SERIF =
  "'Noto Serif CJK SC', 'Songti SC', 'Georgia', serif";

/**
 * 全局 12fps 细腻 35mm 胶片颗粒 + 轻暗角（统一全片跨场景摄影与纸媒质感）
 */
export const DocumentaryFilmGrain: React.FC = () => {
  const frame = useCurrentFrame();
  const seed = Math.floor(frame / 2) % 12;
  const dx = ((seed * 41) % 17) - 8;
  const dy = ((seed * 59) % 17) - 8;

  return (
    <AbsoluteFill style={{ pointerEvents: "none", zIndex: 95 }}>
      <div
        style={{
          position: "absolute",
          inset: -20,
          transform: `translate(${dx}px, ${dy}px)`,
          opacity: 0.06,
          mixBlendMode: "overlay",
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.75) 1px, transparent 0), radial-gradient(rgba(0,0,0,0.65) 1px, transparent 0)",
          backgroundSize: "5px 5px, 8px 8px",
          backgroundPosition: "0 0, 3px 3px",
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(ellipse at center, rgba(0,0,0,0) 60%, rgba(0,0,0,0.34) 100%)",
        }}
      />
    </AbsoluteFill>
  );
};

/**
 * 底部字幕安全区渐变暗角护盾（强制保障 Y: 1320–1720px 字幕 100% 清晰不与主体打架）
 */
export const BottomSafeScrim: React.FC<{ strength?: number }> = ({ strength = 0.88 }) => {
  const pan = useCameraPan();
  // 转场期间底幕平滑交叉过渡，避免两幕叠黑或出现突兀矩形边缘
  const op =
    pan.phase === "entering"
      ? pan.progress
      : pan.phase === "exiting"
      ? 1 - pan.progress
      : 1;

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 0,
        height: 700,
        opacity: op,
        background: `linear-gradient(to top, rgba(12,13,16,${strength}) 0%, rgba(12,13,16,${
          strength * 0.68
        }) 48%, rgba(12,13,16,0) 100%)`,
        pointerEvents: "none",
        zIndex: 40,
      }}
    />
  );
};

/**
 * 顶部眉标安全区渐变护盾（Y: 0–420px）
 */
export const TopSafeScrim: React.FC<{ strength?: number }> = ({ strength = 0.72 }) => {
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        height: 440,
        background: `linear-gradient(to bottom, rgba(12,13,16,${strength}) 0%, rgba(12,13,16,${
          strength * 0.4
        }) 58%, rgba(12,13,16,0) 100%)`,
        pointerEvents: "none",
        zIndex: 40,
      }}
    />
  );
};

/**
 * 上区极简时代眉标（严格锁定在 Y: 135–260px，每幕最多 1 组）
 */
export const EraHeader: React.FC<{
  year: string;
  label: string;
  accent?: string;
  dark?: boolean;
  archiveTag?: string;
  delayFrames?: number;
}> = ({ year, label, accent = PALETTE.crimson, dark = false, archiveTag = "ARCHIVE", delayFrames = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cam = useCameraLayerTransform(0.92);
  const age = frame - delayFrames;
  if (age < 0) return null;

  const pop = spring({
    frame: age,
    fps,
    config: { damping: 16, stiffness: 240 },
  });
  const panOp =
    cam.pan.phase === "entering"
      ? Math.min(1, cam.pan.progress * 1.45)
      : cam.pan.phase === "exiting"
      ? Math.max(0, 1 - cam.pan.progress * 1.5)
      : 1;

  return (
    <div
      style={{
        position: "absolute",
        top: 145,
        left: 72,
        right: 72,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        borderBottom: `1px solid ${dark ? "rgba(22,21,19,0.22)" : "rgba(245,242,235,0.22)"}`,
        paddingBottom: 16,
        opacity: interpolate(age, [0, 6], [0, 1], { extrapolateRight: "clamp" }) * panOp,
        transform: `translate(${cam.tx.toFixed(1)}px, ${(
          interpolate(pop, [0, 1], [-14, 0]) + cam.ty
        ).toFixed(1)}px)`,
        filter: cam.blur > 0.35 ? `blur(${cam.blur.toFixed(2)}px)` : undefined,
        zIndex: 55,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <span
          style={{
            display: "inline-block",
            backgroundColor: accent,
            color: "#ffffff",
            fontFamily: MONO,
            fontWeight: 800,
            fontSize: 30,
            padding: "6px 16px",
            letterSpacing: "0.08em",
          }}
        >
          {year}
        </span>
        <span
          style={{
            fontFamily: MONO,
            fontWeight: 700,
            fontSize: 24,
            letterSpacing: "0.14em",
            color: dark ? "rgba(22,21,19,0.72)" : "rgba(245,242,235,0.78)",
          }}
        >
          {label}
        </span>
      </div>
      <span
        style={{
          fontFamily: MONO,
          fontSize: 20,
          letterSpacing: "0.12em",
          color: dark ? "rgba(22,21,19,0.42)" : "rgba(245,242,235,0.42)",
        }}
      >
        {archiveTag}
      </span>
    </div>
  );
};

export interface SubLine {
  text: string;
  /** 相对当前 Sequence 起点的起始秒数 */
  fromSec: number;
  /** 相对当前 Sequence 起点的结束秒数 */
  toSec: number;
  highlight?: string;
}

/**
 * 平衡中文双行折行器：单行超过 14 个等宽字时，优先在靠近中段的逗号/停顿处换行，
 * 彻底消灭第二行仅剩 1–2 个汉字（如“来。”、“声。”、“掏。”、“少年。”）的孤字折行！
 */
function balanceSubtitleText(raw: string): string {
  if (raw.includes("\n")) return raw;
  const visualLen = (s: string) =>
    Array.from(s).reduce((acc, ch) => acc + (/[\u4e00-\u9fff，。！？、：；]/.test(ch) ? 1.0 : 0.56), 0);
  const total = visualLen(raw);
  if (total <= 14.5) return raw;

  // 优先在逗号处寻找让两行视觉长度最平衡、且第二行不少于 4 字的断点
  const commaIndices: number[] = [];
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === "，" || raw[i] === "、") commaIndices.push(i);
  }
  let bestSplit = -1;
  let bestDiff = 999;
  for (const idx of commaIndices) {
    const left = raw.slice(0, idx + 1);
    const right = raw.slice(idx + 1).trim();
    const lLen = visualLen(left);
    const rLen = visualLen(right);
    if (lLen >= 4 && rLen >= 4 && lLen <= 14.5 && rLen <= 14.5) {
      const diff = Math.abs(lLen - rLen);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestSplit = idx + 1;
      }
    }
  }
  if (bestSplit !== -1) {
    return `${raw.slice(0, bestSplit)}\n${raw.slice(bestSplit).trim()}`;
  }

  // 若无合适逗号，则在视觉中点切分，避开行首标点
  const half = total / 2;
  let acc = 0;
  let splitIdx = Math.floor(raw.length / 2);
  for (let i = 0; i < raw.length; i++) {
    acc += /[\u4e00-\u9fff，。！？、：；]/.test(raw[i]) ? 1.0 : 0.56;
    if (acc >= half) {
      splitIdx = i + 1;
      break;
    }
  }
  while (splitIdx < raw.length && /[，。！？、：；]/.test(raw[splitIdx])) {
    splitIdx++;
  }
  if (splitIdx >= raw.length - 1) return raw;
  return `${raw.slice(0, splitIdx)}\n${raw.slice(splitIdx).trim()}`;
}

/**
 * 底部纯净安全区电影字幕（严格锁定在 Y: 1410–1660px，一次只显示当前短句，自动平衡换行杜绝孤字！）
 */
export const DocSubtitle: React.FC<{
  lines: SubLine[];
  dark?: boolean;
}> = ({ lines, dark = false }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const nowSec = frame / fps;

  const active = lines.find((l) => nowSec >= l.fromSec && nowSec < l.toSec);
  if (!active) return null;

  const age = (nowSec - active.fromSec) * fps;
  const pop = spring({
    frame: Math.max(0, age),
    fps,
    config: { damping: 17, stiffness: 280, mass: 0.55 },
  });
  const blurPx = interpolate(age, [0, 3.5], [3.5, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const balanced = balanceSubtitleText(active.text);

  // 支持跨行与单行高亮关键词着色（浅底用公牛红，暗底用哑光金）
  const renderLine = (lineStr: string) => {
    if (!active.highlight || !lineStr.includes(active.highlight)) {
      return lineStr;
    }
    const parts = lineStr.split(active.highlight);
    return (
      <>
        {parts[0]}
        <span style={{ color: dark ? PALETTE.crimson : PALETTE.gold }}>
          {active.highlight}
        </span>
        {parts.slice(1).join(active.highlight)}
      </>
    );
  };

  const renderText = () => {
    const splitLines = balanced.split("\n");
    return splitLines.map((ln, idx) => (
      <div key={idx} style={{ whiteSpace: "nowrap" }}>
        {renderLine(ln)}
      </div>
    ));
  };

  const shadow = dark
    ? "-1.5px 0 0 rgba(74,123,157,0.35), 1.5px 0 0 rgba(184,18,36,0.35)"
    : "-2.2px 0 1px rgba(74,175,235,0.72), 2.2px 0 1px rgba(210,36,48,0.72), 0 6px 26px rgba(0,0,0,0.92)";

  return (
    <>
      {/* 视口固定底部字幕暗角保护罩（严禁随相机移动，确保 8 方向对角转场瞬间字幕安全区依然 100% 纯净高对比！） */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 540,
          background:
            "linear-gradient(to top, rgba(10,11,14,0.96) 0%, rgba(10,11,14,0.84) 56%, rgba(10,11,14,0) 100%)",
          zIndex: 68,
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 56,
          right: 56,
          top: 1435,
          display: "flex",
          justifyContent: "center",
          textAlign: "center",
          zIndex: 70,
          pointerEvents: "none",
        }}
      >
        <div
          style={{
            fontFamily: CN_SANS,
            fontWeight: 800,
            fontSize: 50,
            lineHeight: 1.36,
            letterSpacing: "0.02em",
            color: dark ? PALETTE.ink : PALETTE.offWhite,
            textShadow: shadow,
            transform: `translateY(${interpolate(pop, [0, 1], [14, 0])}px) scale(${interpolate(
              pop,
              [0, 1],
              [0.96, 1]
            )})`,
            filter: blurPx > 0.1 ? `blur(${blurPx}px)` : undefined,
            opacity: interpolate(age, [0, 2.5], [0, 1], { extrapolateRight: "clamp" }),
            maxWidth: 968,
          }}
        >
          {renderText()}
        </div>
      </div>
    </>
  );
};

/**
 * 丝网斑驳做旧印刷大字（仅用于核心历史数字：72-10、38 PTS、6-0）
 */
export const DistressedPrintText: React.FC<{
  text: string;
  fontSize: number;
  color?: string;
  filterId: string;
  letterSpacing?: string;
  style?: React.CSSProperties;
}> = ({
  text,
  fontSize,
  color = PALETTE.offWhite,
  filterId,
  letterSpacing = "-0.02em",
  style,
}) => {
  return (
    <div style={{ position: "relative", display: "inline-block", ...style }}>
      <svg width="0" height="0" style={{ position: "absolute" }}>
        <defs>
          <filter id={filterId} x="-6%" y="-6%" width="112%" height="112%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.065"
              numOctaves="2"
              seed="13"
              result="n"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="n"
              scale="3.6"
              xChannelSelector="R"
              yChannelSelector="G"
              result="r"
            />
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.46"
              numOctaves="2"
              seed="23"
              result="sp"
            />
            <feColorMatrix
              in="sp"
              type="matrix"
              values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 3.4 -0.58"
              result="sm"
            />
            <feComposite in="r" in2="sm" operator="in" />
          </filter>
        </defs>
      </svg>
      <div
        style={{
          fontFamily: CN_DISPLAY,
          fontWeight: 900,
          fontSize,
          lineHeight: 0.94,
          letterSpacing,
          color,
          filter: `url(#${filterId})`,
          whiteSpace: "nowrap",
          userSelect: "none",
        }}
      >
        {text}
      </div>
    </div>
  );
};

/**
 * 收敛的 2 种闪切/暗切电影转场覆层（ShutterFlash 3帧快门白闪 / DipOverlay 短促暗切）
 */
export const ShutterFlash: React.FC<{ atFrame: number; intensity?: number }> = ({
  atFrame,
  intensity = 0.72,
}) => {
  const frame = useCurrentFrame();
  const d = frame - atFrame;
  if (d < 0 || d > 4) return null;
  const op = interpolate(d, [0, 1, 4], [intensity, intensity * 0.65, 0], {
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill
      style={{
        backgroundColor: `rgba(248, 244, 236, ${op})`,
        pointerEvents: "none",
        zIndex: 85,
      }}
    />
  );
};

export const DipOverlay: React.FC<{ startFrame: number; duration?: number }> = ({
  startFrame,
  duration = 5,
}) => {
  const frame = useCurrentFrame();
  const d = frame - startFrame;
  if (d < 0 || d > duration) return null;
  const half = duration / 2;
  const op =
    d <= half
      ? interpolate(d, [0, half], [0, 0.96])
      : interpolate(d, [half, duration], [0.96, 0]);
  return (
    <AbsoluteFill
      style={{
        backgroundColor: `rgba(12, 13, 16, ${op})`,
        pointerEvents: "none",
        zIndex: 85,
      }}
    />
  );
};

/**
 * 档案米白新闻纸质感底板（L1 层：自动响应俯拍相机 0.35× 慢速视差与 62% 宽羽化无缝衔接！）
 */
export const ArchivalPaperBg: React.FC<{ style?: React.CSSProperties }> = ({ style }) => {
  const pan = useCameraPan();
  const revealMask = getBackdropRevealMask(pan);
  const dotTx = pan.camX * 0.35;
  const dotTy = pan.camY * 0.35;

  return (
    <AbsoluteFill
      style={{
        background:
          "radial-gradient(circle at 50% 42%, #f4efe2 0%, #ebe2ce 68%, #d9ccb2 100%)",
        overflow: "hidden",
        WebkitMaskImage: revealMask,
        maskImage: revealMask,
        ...style,
      }}
    >
      <svg
        width="130%"
        height="130%"
        style={{
          position: "absolute",
          left: "-15%",
          top: "-15%",
          opacity: 0.16,
          mixBlendMode: "multiply",
          transform: `translate(${dotTx.toFixed(1)}px, ${dotTy.toFixed(1)}px)`,
        }}
      >
        <defs>
          <pattern
            id="editorialNewsDots"
            width="9"
            height="9"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(24)"
          >
            <circle cx="4.5" cy="4.5" r="1.2" fill="#7c6f59" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#editorialNewsDots)" />
      </svg>
      <div
        style={{
          position: "absolute",
          inset: 0,
          boxShadow: "inset 0 0 130px rgba(80, 62, 36, 0.34)",
        }}
      />
    </AbsoluteFill>
  );
};
