import React, { createContext, useContext } from "react";
import { Easing, interpolate, useCurrentFrame } from "remotion";

/**
 * 全 8 方向俯拍运动控制相机移动方向（正四向 + 四对角，告别呆板上下左右！）
 */
export type PanDir =
  | "right"
  | "left"
  | "down"
  | "up"
  | "up-right"
  | "up-left"
  | "down-right"
  | "down-left";

/**
 * V8 三层光学入镜层级：
 * - near (近景层 depth >= 1.35): 离镜头最近、速度最快（14 帧），从镜头左/右旁边超大强虚化（blur 14px->0, scale 1.36->1）迅猛抽焦入镜！
 * - mid  (中景层 0.85 < depth < 1.35): 焦平面中速（20 帧），自由沿 8 个方向之一稳健滑入镜！
 * - far  (底层/远景 depth <= 0.85): 离镜头最远、速度最慢（28 帧），仿佛从深处远方由小到大、微虚化推进镜头（scale 0.72->1, blur 6.5px->0）！
 */
export type EntranceTier = "near" | "mid" | "far" | "none";

const DIR_UNIT: Record<PanDir, { ux: number; uy: number }> = {
  right: { ux: 1, uy: 0 },
  left: { ux: -1, uy: 0 },
  down: { ux: 0, uy: 1 },
  up: { ux: 0, uy: -1 },
  "up-right": { ux: 0.707, uy: -0.707 },
  "up-left": { ux: -0.707, uy: -0.707 },
  "down-right": { ux: 0.707, uy: 0.707 },
  "down-left": { ux: -0.707, uy: 0.707 },
};

export function resolveEntranceTier(depth: number, explicit?: EntranceTier): EntranceTier {
  if (explicit) return explicit;
  if (depth >= 1.35) return "near";
  if (depth <= 0.85) return "far";
  return "mid";
}

/**
 * V8 统一三层光学入镜计算钩子（严格保持“近快远慢”时间差：近 14f < 中 20f < 远 28f）：
 */
export function useLayeredEntrance(opts: {
  depth: number;
  enterFrame?: number;
  tier?: EntranceTier;
  enterDir?: PanDir;
  nearSide?: -1 | 1;
  nearScale?: number;
  nearBlur?: number;
  farScale?: number;
  midDist?: number;
}): {
  tx: number;
  ty: number;
  scale: number;
  blur: number;
  opacity: number;
  tier: EntranceTier;
} {
  const frame = useCurrentFrame();
  const tier = resolveEntranceTier(opts.depth, opts.tier);
  if (tier === "none") {
    return { tx: 0, ty: 0, scale: 1, blur: 0, opacity: 1, tier };
  }

  const enterFrame = opts.enterFrame ?? 0;
  const age = frame - enterFrame;
  if (age < 0) {
    return { tx: 0, ty: 0, scale: 1, blur: 0, opacity: 0, tier };
  }

  // 1) 近景层（最靠近镜头）：14 帧迅猛从镜头左/右旁边超大强虚化抽焦掠入！
  if (tier === "near") {
    const dur = 14;
    if (age >= dur) return { tx: 0, ty: 0, scale: 1, blur: 0, opacity: 1, tier };
    const p = interpolate(age, [0, dur], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
    const inv = 1 - p;
    const side = opts.nearSide ?? 1;
    const nScale = opts.nearScale ?? 1.36;
    const nBlur = opts.nearBlur ?? 14;
    return {
      tx: side * 265 * inv,
      ty: -38 * inv,
      scale: 1 + (nScale - 1) * inv,
      blur: nBlur * Math.pow(inv, 1.3),
      opacity: interpolate(age, [0, 4], [0, 1], { extrapolateRight: "clamp" }),
      tier,
    };
  }

  // 2) 最底层（远景层）：28 帧舒缓从深处远方由小到大、轻空气虚化推进镜头！
  if (tier === "far") {
    const dur = 28;
    if (age >= dur) return { tx: 0, ty: 0, scale: 1, blur: 0, opacity: 1, tier };
    const p = interpolate(age, [0, dur], [0, 1], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: Easing.out(Easing.cubic),
    });
    const inv = 1 - p;
    const fScale = opts.farScale ?? 0.72;
    return {
      tx: 0,
      ty: 18 * inv,
      scale: fScale + (1 - fScale) * p,
      blur: 6.5 * Math.pow(inv, 1.15),
      opacity: interpolate(age, [0, 10], [0, 1], { extrapolateRight: "clamp" }),
      tier,
    };
  }

  // 3) 中间层（焦平面）：20 帧中速沿 8 个方向之一自由滑入焦平面！
  const dur = 20;
  if (age >= dur) return { tx: 0, ty: 0, scale: 1, blur: 0, opacity: 1, tier };
  const p = interpolate(age, [0, dur], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });
  const inv = 1 - p;
  const dir = opts.enterDir ?? "down-right";
  const { ux, uy } = DIR_UNIT[dir];
  const dist = opts.midDist ?? 255;
  return {
    tx: ux * dist * inv,
    ty: uy * dist * inv,
    scale: 0.94 + 0.06 * p,
    blur: 3.2 * inv,
    opacity: interpolate(age, [0, 5], [0, 1], { extrapolateRight: "clamp" }),
    tier,
  };
}

/**
 * 将 8 方向映射为 9:16 竖屏焦平面 (1.0×) 相机位移向量 (dx, dy)
 * 对角采用 (1080, 1540) 匹配竖屏对角视角，确保斜向移出干净彻底无残角！
 */
export function getPanVector(dir: PanDir): { dx: number; dy: number } {
  switch (dir) {
    case "right":
      return { dx: 1080, dy: 0 };
    case "left":
      return { dx: -1080, dy: 0 };
    case "down":
      return { dx: 0, dy: 1920 };
    case "up":
      return { dx: 0, dy: -1920 };
    case "up-right":
      return { dx: 1080, dy: -1540 };
    case "up-left":
      return { dx: -1080, dy: -1540 };
    case "down-right":
      return { dx: 1080, dy: 1540 };
    case "down-left":
      return { dx: -1080, dy: 1540 };
  }
}

export interface CameraPanState {
  /** 焦平面 (1.0×) 相机平移像素偏移：进场 (+dx,+dy)->(0,0)，退场 (0,0)->(-dx,-dy) */
  camX: number;
  camY: number;
  /** 0..1 相机瞬时速度包络 sin(p * PI)，驱动近快远慢快门动感模糊与轻微广角呼吸 */
  velocity: number;
  /** 当前相位 */
  phase: "idle" | "entering" | "exiting";
  /** 0..1 过渡进度 */
  progress: number;
  /** 相机运动方向（8 方向之一：镜头从 A 移向 B 的方向） */
  dir?: PanDir;
}

const IDLE_STATE: CameraPanState = {
  camX: 0,
  camY: 0,
  velocity: 0,
  phase: "idle",
  progress: 0,
};

const CameraPanContext = createContext<CameraPanState>(IDLE_STATE);

/**
 * 嵌套可组合的俯拍相机状态提供器：
 * 同时兼容 MainVideo 幕间大平移 + 幕内子节拍平移（自动叠加互不冲突！）
 */
export const CameraPanProvider: React.FC<{
  state: CameraPanState;
  children: React.ReactNode;
}> = ({ state, children }) => {
  const parent = useContext(CameraPanContext);

  const merged: CameraPanState =
    parent.phase === "idle"
      ? state
      : state.phase === "idle"
      ? parent
      : {
          camX: parent.camX + state.camX,
          camY: parent.camY + state.camY,
          velocity: Math.min(1, parent.velocity + state.velocity),
          phase: state.phase,
          progress: state.progress,
          dir: state.dir ?? parent.dir,
        };

  return <CameraPanContext.Provider value={merged}>{children}</CameraPanContext.Provider>;
};

export function useCameraPan(): CameraPanState {
  return useContext(CameraPanContext);
}

/**
 * 真实实体微距展台 8 方向多平面光学景深换算：
 * 将相机位移拆分为“刚体焦平面移动 (1.0×)” + “归一化单位向量的统一像素景深偏移 ((depth - 1.0) * 340px)”：
 * 无论正交四向还是四对角移动，近景(L4) 始终优雅领先主角(L3) ~220px、领先远景(L2) ~350px，绝不斜向失控穿模！
 */
export function useCameraLayerTransform(depth: number): {
  tx: number;
  ty: number;
  scale: number;
  blur: number;
  isMoving: boolean;
  pan: CameraPanState;
} {
  const pan = useCameraPan();
  if (pan.phase === "idle" && pan.camX === 0 && pan.camY === 0) {
    return { tx: 0, ty: 0, scale: 1, blur: 0, isMoving: false, pan };
  }

  const uX = pan.camX / 1080;
  const uY = pan.camY / 1920;
  const mag = Math.max(1, Math.hypot(uX, uY));
  const PARALLAX_PX = 340;
  const depthOffset = (depth - 1.0) * PARALLAX_PX;

  const tx = pan.camX + (uX / mag) * depthOffset;
  const ty = pan.camY + (uY / mag) * depthOffset;

  const scaleDelta =
    depth >= 1.4 ? 0.028 : depth >= 0.95 ? 0.008 : depth >= 0.55 ? -0.01 : -0.016;
  const scale = 1 + pan.velocity * scaleDelta;

  const blurMax = depth >= 1.4 ? 2.4 : depth >= 0.95 ? 1.2 : depth >= 0.55 ? 0.55 : 0;
  const blur = pan.velocity * blurMax;

  return { tx, ty, scale, blur, isMoving: true, pan };
}

/**
 * 全 8 方向 L1 桌面底板超宽软羽化无缝衔接遮罩（62% 视口柔光带）：
 * 按相机实际移动角度生成对应方向的 CSS 线性渐变遮罩，正交与对角 8 方向均 100% 零硬边、零黑缝！
 */
const DIR_GRADIENT_ANGLE: Record<PanDir, number> = {
  up: 0,
  "up-right": 36,
  right: 90,
  "down-right": 144,
  down: 180,
  "down-left": 216,
  left: 270,
  "up-left": 324,
};

export function getBackdropRevealMask(pan: CameraPanState): string | undefined {
  if (pan.phase !== "entering" || !pan.dir) return undefined;
  const p = Math.max(0, Math.min(1, pan.progress));
  const feather = 62;
  const half = feather / 2;
  const angle = DIR_GRADIENT_ANGLE[pan.dir];
  const edge = (1 - p) * (100 + feather) - half;

  return `linear-gradient(${angle}deg, rgba(0,0,0,0) ${(edge - half).toFixed(1)}%, rgba(0,0,0,1) ${(
    edge + half
  ).toFixed(1)}%)`;
}

/**
 * 通用光学深度层包装器：让场景内任意元素自动以指定光学景深参与 8 方向俯拍相机平移，
 * 并可选开启 V8 三层光学入镜（entrance: "near" | "mid" | "far" | "none"）！
 */
export const DepthLayer: React.FC<{
  depth: number;
  zIndex?: number;
  fadeDuringPan?: boolean;
  fastExitFade?: boolean;
  entrance?: EntranceTier;
  enterFrame?: number;
  enterDir?: PanDir;
  nearSide?: -1 | 1;
  nearScale?: number;
  nearBlur?: number;
  farScale?: number;
  midDist?: number;
  origin?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({
  depth,
  zIndex,
  fadeDuringPan = false,
  fastExitFade = false,
  entrance = "none",
  enterFrame = 0,
  enterDir,
  nearSide,
  nearScale,
  nearBlur,
  farScale,
  midDist,
  origin = "50% 48%",
  style,
  children,
}) => {
  const { tx, ty, scale, blur, isMoving, pan } = useCameraLayerTransform(depth);
  const ent = useLayeredEntrance({
    depth,
    enterFrame,
    tier: entrance,
    enterDir,
    nearSide,
    nearScale: nearScale ?? 1.24,
    nearBlur,
    farScale,
    midDist,
  });

  let extraOpacity = 1;
  if (fastExitFade) {
    if (pan.phase === "entering") {
      extraOpacity = Math.min(1, pan.progress * 1.45);
    } else if (pan.phase === "exiting") {
      extraOpacity = Math.max(0, 1 - pan.progress * 2.6);
    }
  } else if (fadeDuringPan) {
    if (pan.phase === "entering") {
      extraOpacity = Math.min(1, pan.progress * 1.4);
    } else if (pan.phase === "exiting") {
      extraOpacity = Math.max(0, 1 - pan.progress * 1.35);
    }
  }

  const totalTx = tx + ent.tx;
  const totalTy = ty + ent.ty;
  const totalScale = scale * ent.scale;
  const totalBlur = blur + ent.blur;
  const hasTransform = isMoving || Math.abs(ent.tx) > 0.1 || Math.abs(ent.ty) > 0.1 || Math.abs(ent.scale - 1) > 0.001;

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        zIndex,
        opacity: extraOpacity * ent.opacity,
        transform: hasTransform
          ? `translate(${totalTx.toFixed(1)}px, ${totalTy.toFixed(1)}px) scale(${totalScale.toFixed(4)})`
          : undefined,
        transformOrigin: origin,
        filter: totalBlur > 0.35 ? `blur(${totalBlur.toFixed(2)}px)` : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  );
};
