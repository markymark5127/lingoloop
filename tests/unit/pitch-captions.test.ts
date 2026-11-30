import { describe, expect, it } from "vitest";
import { PitchDict, accentName, accentNotation, annotateLine, chunkAccent, contentChunks, lookupCandidates, moraPitch, parseKanjiumLine } from "@/lib/pitch";
import { buildVtt, captionMatch, captionProblems, cueText } from "@/lib/content/captions";
import { VideoBody } from "@/lib/content/schemas";
import { STARTER_VIDEOS_JA } from "@/lib/content/japanese/content";

// Real lines from Kanjium's accents.txt.
const SAMPLE = ["箸\tはし\t1", "橋\tはし\t2", "端\tはし\t0", "端\tはた\t0", "学校\tがっこう\t0", "猫\tねこ\t1", "ケーキ\t\t1", "ああ\t\t0", "大分\tだいぶ\t(副)0,(形動)0", "一寸\tちょっと\t(副)1,(感)1", "食べる\tたべる\t2", "今日\tきょう\t1", "雨\tあめ\t1", "降る\tふる\t1", "林檎\tりんご\t0", "有る\tある\t1", "在る\tある\t1", "不思議\tふしぎ\t0", "静か\tしずか\t1", "ん\t\t1"];
const dict = new PitchDict(SAMPLE.map((l) => parseKanjiumLine(l)!));

describe("Kanjium parsing", () => {
  it("parses word, reading and accents", () => {
    expect(parseKanjiumLine("橋\tはし\t2")).toEqual({ word: "橋", reading: "はし", accents: [2] });
    expect(parseKanjiumLine("１\tひと\t0,2")).toEqual({ word: "１", reading: "ひと", accents: [0, 2] });
  });
  it("uses the word as reading for kana-only words", () => {
    expect(parseKanjiumLine("ケーキ\t\t1")).toEqual({ word: "ケーキ", reading: "ケーキ", accents: [1] });
  });
  it("drops part-of-speech tags and dedupes", () => {
    expect(parseKanjiumLine("大分\tだいぶ\t(副)0,(形動)0")?.accents).toEqual([0]);
    expect(parseKanjiumLine("x\ty\t(名)4,2,(代)4,3")?.accents).toEqual([4, 2, 3]);
  });
  it("rejects malformed lines", () => {
    expect(parseKanjiumLine("")).toBeNull();
    expect(parseKanjiumLine("word only")).toBeNull();
    expect(parseKanjiumLine("x\ty\t")).toBeNull();
  });
});

describe("dictionary lookup", () => {
  it("distinguishes homophones by surface", () => {
    expect(dict.lookup("箸", "はし")).toEqual([1]);
    expect(dict.lookup("橋", "はし")).toEqual([2]);
  });
  it("matches katakana readings against hiragana keys", () => {
    expect(dict.lookup("ケーキ", "ケーキ")).toEqual([1]);
  });
  it("falls back to surface only when the word has one reading", () => {
    expect(dict.lookup("学校")).toEqual([0]);
    expect(dict.lookup("端")).toBeNull(); // はし / はた — ambiguous
    expect(dict.lookup("端", "はた")).toEqual([0]);
  });
});

describe("per-word accents", () => {
  it("annotates dictionary words and skips particles and punctuation", () => {
    expect(annotateLine("猫 は 学校 で ケーキ を 食べる 。", "ねこ は がっこう で ケーキ を たべる 。", dict)).toEqual([1, null, 0, null, 1, null, 2, null]);
  });
  it("uses the polite-form rule for conjugated verbs", () => {
    expect(chunkAccent("食べます", "たべます", dict)).toBe(3); // たべま↓す
    expect(chunkAccent("食べました", "たべました", dict)).toBe(3); // たべま↓した
    expect(chunkAccent("食べません", "たべません", dict)).toBe(4); // たべませ↓ん
    expect(chunkAccent("食べましょう", "たべましょう", dict)).toBe(4); // たべましょ↓う
    expect(chunkAccent("行きませんでした", "いきませんでした", dict)).toBe(4);
  });
  it("leaves other conjugated forms unknown instead of guessing", () => {
    expect(chunkAccent("寝ています", "ねています", dict)).toBe(4); // ねていま↓す: polite ending still applies
    expect(chunkAccent("降ってる", "ふってる", dict)).toBeNull();
  });
  it("finds kana-written words listed under kanji, only when homophones agree", () => {
    expect(chunkAccent("りんご", "りんご", dict)).toBe(0); // 林檎
    expect(chunkAccent("ある", "ある", dict)).toBe(1); // 有る / 在る agree
    expect(chunkAccent("はし", "はし", dict)).toBeNull(); // 箸¹ / 橋² / 端⁰ disagree
  });
  it("handles attributive な-adjectives and explanatory ん", () => {
    expect(chunkAccent("ふしぎな", "ふしぎな", dict)).toBe(0);
    expect(chunkAccent("静かな", "しずかな", dict)).toBe(1);
    expect(annotateLine("見つけた ん だ 。", "みつけた ん だ 。", dict)).toEqual([null, null, null, null]);
  });
  it("ignores punctuation attached to a chunk", () => {
    expect(chunkAccent("猫！", "ねこ！", dict)).toBe(1);
  });
  it("tolerates a reading with different word breaks", () => {
    expect(annotateLine("猫 は 学校", "ねこは がっこう", dict)).toEqual([1, null, 0]);
  });
  it("counts content words and candidates", () => {
    expect(contentChunks("猫 は 学校 で 。")).toBe(2);
    expect(lookupCandidates("猫 は 学校", "ねこ は がっこう").words.sort()).toEqual(["がっこう", "ねこ", "学校", "猫"].sort());
  });
});

describe("accent shapes", () => {
  it("names the four patterns", () => {
    expect(accentName("はし", 0)).toBe("heiban");
    expect(accentName("はし", 1)).toBe("atamadaka");
    expect(accentName("はし", 2)).toBe("odaka");
    expect(accentName("たまご", 2)).toBe("nakadaka");
  });
  it("marks high morae and the drop", () => {
    expect(moraPitch("はし", 1)).toEqual([{ mora: "は", high: true, drop: true }, { mora: "し", high: false, drop: false }]);
    expect(moraPitch("がっこう", 0).map((m) => m.high)).toEqual([false, true, true, true]);
    expect(moraPitch("はし", 2)[1]).toEqual({ mora: "し", high: true, drop: true }); // odaka drops onto the particle
    expect(accentNotation("たべます", 3)).toBe("たべま↓す");
    expect(accentNotation("きょう", 1)).toBe("きょ↓う");
  });
});

describe("closed captions", () => {
  const scene = { text: "猫 は 学校 で 寝ています 。", reading: "ねこ は がっこう で ねています 。", pitch: [1, null, 0, null, 3, null] };

  it("puts furigana on kanji words in Japanese cues", () => {
    expect(cueText(scene, "ja")).toBe("<ruby>猫<rt>ねこ</rt></ruby>は<ruby>学校<rt>がっこう</rt></ruby>で<ruby>寝ています<rt>ねています</rt></ruby>。");
  });
  it("keeps Spanish cues plain and escapes markup", () => {
    expect(cueText({ text: "¿Tú & yo <3?" }, "es")).toBe("¿Tú &amp; yo &lt;3?");
  });
  it("builds a WebVTT track", () => {
    const vtt = buildVtt([scene, { text: "ケーキ だ ！", reading: "ケーキ だ ！" }], [{ start: 0, end: 2500 }, { start: 2950, end: 61000 }], "ja");
    expect(vtt.startsWith("WEBVTT\n\n1\n00:00:00.000 --> 00:00:02.500\n<ruby>猫")).toBe(true);
    expect(vtt).toContain("2\n00:00:02.950 --> 00:01:01.000\nケーキだ！");
  });
  it("requires readings and aligned pitch for Japanese", () => {
    expect(captionProblems([scene], "ja")).toEqual([]);
    expect(captionProblems([{ ...scene, pitch: undefined }], "ja")).toEqual(["scene 1: missing pitch accent annotation"]);
    expect(captionProblems([{ ...scene, pitch: [1] }], "ja")).toEqual(["scene 1: pitch accents don't line up with the caption's words"]);
    expect(captionProblems([{ ...scene, reading: undefined }], "ja")).toContain("scene 1: missing kana reading");
    expect(captionProblems([{ ...scene, reading: "ねこ は 学校 で ねています 。" }], "ja")).toContain("scene 1: reading contains kanji");
    expect(captionProblems([{ text: "Hola" }], "es")).toEqual([]);
  });
  it("starter Japanese videos pass the caption check once annotated", () => {
    for (const v of STARTER_VIDEOS_JA) {
      const scenes = v.body.scenes.map((s) => ({ ...s, pitch: annotateLine(s.text, s.reading, dict) }));
      expect(captionProblems(scenes, "ja"), v.title).toEqual([]);
      expect(VideoBody.safeParse({ ...v.body, scenes }).success).toBe(true);
    }
  });
});

describe("spoken vs. caption match", () => {
  const scene = { text: "猫 は 学校 で 寝ています 。", reading: "ねこ は がっこう で ねています 。" };
  it("accepts the same line written differently", () => {
    expect(captionMatch(scene, "猫は学校で寝ています。", "ja")).toBe(1);
    expect(captionMatch(scene, "ねこはがっこうでねています", "ja")).toBe(1); // transcribed in kana
    expect(captionMatch(scene, "ネコは学校で寝ています", "ja")).toBeGreaterThan(0.8);
  });
  it("rejects a different line", () => {
    expect(captionMatch(scene, "今日は雨が降っています", "ja")).toBeLessThan(0.5);
  });
  it("ignores case, accents and punctuation in Spanish", () => {
    expect(captionMatch({ text: "¡Qué día tan raro!" }, "que dia tan raro", "es")).toBe(1);
    expect(captionMatch({ text: "¡Qué día tan raro!" }, "Mañana voy a la playa", "es")).toBeLessThan(0.5);
  });
});
