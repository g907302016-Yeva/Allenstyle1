import React, { createContext, useContext } from "react";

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
 * 通用光学深度层包装器：让场景内任意元素自动以指定光学景深参与 8 方向俯拍相机平移！
 */
export const DepthLayer: React.FC<{
  depth: number;
  zIndex?: number;
  fadeDuringPan?: boolean;
  fastExitFade?: boolean;
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({ depth, zIndex, fadeDuringPan = false, fastExitFade = false, style, children }) => {
  const { tx, ty, scale, blur, isMoving, pan } = useCameraLayerTransform(depth);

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

  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        zIndex,
        opacity: extraOpacity,
        transform: isMoving
          ? `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${scale.toFixed(4)})`
          : undefined,
        transformOrigin: "50% 48%",
        filter: blur > 0.35 ? `blur(${blur.toFixed(2)}px)` : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  );
};
