import timelineData from "../timelineData.json";

export interface BeatRecord {
  id: string;
  mood: string;
  text: string;
  display: string;
  start: number;
  end: number;
  next_start: number;
  words: { w: string; s: number; e: number }[];
}

/**
 * 读取指定幕（1..11）对应的实际旁白起始相对秒数与时长，
 * 支持按关键词在 Whisper 字级时间戳中自动查找精确触发时刻（确保 100% 音画严丝合缝）
 */
export function getSceneTiming(sceneNum: number) {
  const key = `s${sceneNum}` as keyof typeof timelineData.scenes;
  const sc = timelineData.scenes[key];
  const beat = timelineData.beats[sceneNum - 1] as BeatRecord;
  const sceneStartSec = sc.from / timelineData.fps;
  const sceneDurSec = sc.duration / timelineData.fps;
  const speakStart = Math.max(0, beat.start - sceneStartSec);
  const speakEnd = Math.max(speakStart + 0.5, beat.end - sceneStartSec);

  // 拼接整段字级文本并建立“字符索引 → 精确起始秒数”映射，彻底解决多字中文词组被 Whisper 拆单字导致漏匹配的问题！
  let fullText = "";
  const charTimes: number[] = [];
  for (const w of beat.words) {
    const token = w.w.trim();
    if (!token) continue;
    const dur = Math.max(0.02, w.e - w.s);
    for (let i = 0; i < token.length; i++) {
      fullText += token[i];
      charTimes.push(w.s + (dur * i) / token.length);
    }
  }

  /** 在本段字级时间戳中查找包含任意关键字（支持多字短语与单字）的首次出现相对秒数，查不到则回退到比例时刻 */
  const findSec = (keywords: string[], fallbackRatio: number): number => {
    for (const kw of keywords) {
      const idx = fullText.indexOf(kw);
      if (idx !== -1 && idx < charTimes.length) {
        return Math.max(0, charTimes[idx] - sceneStartSec);
      }
    }
    return speakStart + (speakEnd - speakStart) * fallbackRatio;
  };

  return {
    from: sc.from,
    duration: sc.duration,
    sceneStartSec,
    sceneDurSec,
    speakStart,
    speakEnd,
    findSec,
    beat,
  };
}
