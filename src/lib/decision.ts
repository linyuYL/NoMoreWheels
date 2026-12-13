export type Candidate = {
  name: string;
  url: string;
  excerpt: string;
  source: string;
  date: string;
  license?: string;
  stars?: number;
  updated?: string;
  official?: string;
};
export type Need = { term: string; required: boolean };
export type Status = "Supported" | "Partial" | "Unsupported" | "Unknown";
export const topics: [RegExp, string][] = [
  [/nomorewheels|idea.*exist|创意.*存在/i, "idea validation"],
  [/pdf.*(edit|编辑)|编辑.*pdf/i, "PDF editor"],
  [/ocr|文字识别/i, "OCR"],
  [/剪贴板|clipboard/i, "clipboard"],
  [/wallpaper|桌面美化|壁纸/i, "live wallpaper"],
  [/dock|程序坞/i, "dock"],
  [/widgets?|小组件/i, "widgets"],
  [/auto.hide|自动隐藏/i, "auto-hide"],
  [/论文|research paper/i, "research paper"],
  [/复现|reproduc/i, "reproducibility"],
  [/助手|assistant/i, "assistant"],
  [/checklist|清单/i, "checklist"],
  [/机器人|机械臂|robot/i, "robot dataset"],
  [/质量|quality|异常/i, "data quality"],
  [/掉帧|frame drop/i, "frame drop"],
  [/时间同步|时间不同步|time sync/i, "time sync"],
  [/新闻|news/i, "news"],
  [/摘要|summar/i, "summarizer"],
  [/每日|daily/i, "daily"],
  [/github.*(search|搜索)|搜索.*github/i, "GitHub repository search"],
  [/替代|alternative/i, "alternatives"],
  [/跨设备|cross.device|sync|同步/i, "sync"],
];
const constraints: [RegExp, string][] = [
  [/\bfree\b|免费|不付费|不要付费/i, "Free"],
  [/^(?!.*(?:不付费|不要付费)).*(?:付费|paid only)/i, "Paid"],
  [/open.source|开源/i, "Open source"],
  [/windows|win1[01]/i, "Windows"],
  [/linux/i, "Linux"],
  [/macos/i, "macOS"],
  [/android|安卓/i, "Android"],
  [/离线|本地|offline|local\b/i, "Offline"],
  [/cloud|云端/i, "Cloud"],
  [/隐私|private/i, "Private"],
  [/中文|chinese/i, "Chinese"],
];
export function parse(q: string) {
  const features = topics
    .filter(([pattern]) => pattern.test(q))
    .map(([, term]) => term);
  const limits = constraints
    .filter(([pattern]) => pattern.test(q))
    .map(([, term]) => term);
  const words =
    q
      .toLowerCase()
      .match(/[a-z0-9+#]{2,}|[\u4e00-\u9fff]{2,}/g)
      ?.filter(
        (w) =>
          !"an and the that with for my need want please help me to build find tool software open source free windows app something anything some can you paid only offline local is it a"
            .split(" ")
            .includes(w),
      ) ?? [];
  if (!features.length && words.length)
    features.push(words.slice(0, 4).join(" ").slice(0, 65));
  if (features.includes("alternatives") && words.length > 1)
    features.unshift(
      words
        .filter((w) => !w.startsWith("alternative"))
        .slice(0, 2)
        .join(" ") + " alternative",
    );
  return {
    intent: /build|开发|创意/i.test(q)
      ? "Validate"
      : /替代|alternative/i.test(q)
        ? "Alternatives"
        : "Find",
    features,
    needs: [...new Set([...features, ...limits])].map((term) => ({
      term,
      required: !new RegExp(
        "(?:optional|可选)[:： ]*" + escapeRegex(term),
        "i",
      ).test(q),
    })),
  };
}
function escapeRegex(s: string) {
  return s.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
}
const aliases: Record<string, string> = {
  assistant: "assistant|copilot|agent",
  "Open source": "open[ -]source",
  "PDF editor": "pdf editor|edit(?:ing)? pdf",
  "live wallpaper": "(?:live|animated|dynamic) (?:desktop )?wallpaper",
  Offline: "offline|runs? locally",
  Free: "free(?! (?:trial|tier|plan|version|sample|demo))",
  Private: "privacy.focused",
  "GitHub repository search":
    "(?:search|find|discover)(?: for| similar| open.source)? (?:github )?(?:repositories|repos|projects)|github (?:repository|repo|project) search|search github before you build",
  "robot dataset": "(?:real-)?robot(?:ics)? dataset",
  "data quality": "data(?:set)? quality",
  "research paper": "(?:research|academic|scientific) paper",
  reproducibility: "reproduc(?:ible|e|ibility|ing)",
  sync: "sync(?:hronization|ing)?|across (?:multiple )?devices|cross.device",
  summarizer: "summar\\w+",
  "idea validation":
    "idea validation|validate (?:your )?idea|pre-build reality check|search github before you build|idea already exists",
};
export function check(c: Candidate, term: string): Status {
  const pattern = aliases[term] ?? escapeRegex(term);
  const match = "(?<![\\p{L}\\d])(?:" + pattern + ")(?:s)?(?![\\p{L}\\d])";
  const evidence = c.excerpt;
  if (
    term === "idea validation" &&
    /awesome[- ]|list of|services ranging/i.test(c.name + " " + evidence)
  )
    return "Unknown";
  if (
    new RegExp(
      "(?:no |without |not |does not support )" +
        match +
        "|" +
        match +
        " (?:is )?(?:unsupported|not supported)",
      "iu",
    ).test(evidence)
  )
    return "Unsupported";
  if (
    term === "Open source" &&
    /^(MIT|Apache-2.0|BSD-[23]-Clause|ISC|MPL-2.0|(A?GPL|LGPL)-[23]\.0(-only|-or-later)?)$/.test(
      c.license ?? "",
    )
  )
    return "Supported";
  if (new RegExp(match, "iu").test(evidence)) return "Supported";
  if (term === "Free" && /\bfree (trial|tier|plan|version)/i.test(evidence))
    return "Partial";
  if (
    term.split(" ").length > 1 &&
    term
      .split(" ")
      .some(
        (w) =>
          w.length >= 3 &&
          new RegExp("\\b" + escapeRegex(w) + "\\b", "i").test(evidence),
      )
  )
    return "Partial";
  return "Unknown";
}
export function rank(items: Candidate[], needs: Need[]) {
  const rows = items
    .map((item) => {
      const cells = needs.map((n) => check(item, n.term));
      const score = cells.reduce(
        (v, s, i) =>
          v +
          (s === "Supported"
            ? 3
            : s === "Partial"
              ? 1
              : s === "Unsupported" && needs[i].required
                ? -5
                : 0),
        0,
      );
      return { ...item, cells, score };
    })
    .filter((r) => ["Supported", "Partial"].includes(r.cells[0]))
    .sort(
      (a, b) =>
        Number(b.cells[0] === "Supported") -
          Number(a.cells[0] === "Supported") || b.score - a.score,
    )
    .slice(0, 5);
  const covers = (set: typeof rows) =>
    needs.every(
      (n, i) => !n.required || set.some((r) => r.cells[i] === "Supported"),
    );
  const safe = rows.filter(
    (r) => !r.cells.some((s, i) => needs[i].required && s === "Unsupported"),
  );
  const single = safe.find((r) => covers([r]));
  const compatible = safe.filter((row) =>
    needs.every(
      (n, i) =>
        !n.required ||
        !constraints.some(([, term]) => term === n.term) ||
        row.cells[i] === "Supported",
    ),
  );
  const pair = compatible
    .flatMap((a, i) => compatible.slice(i + 1).map((b) => [a, b]))
    .find(covers);
  const mod = rows.find(
    (r) =>
      r.cells[0] === "Supported" &&
      check(r, "Open source") === "Supported" &&
      r.cells.some((s, i) => s === "Unsupported" && needs[i].required),
  );
  if (single) return { rows, decision: "Use", picks: [single.name] };
  if (pair)
    return { rows, decision: "Combine", picks: pair.map((r) => r.name) };
  if (mod) return { rows, decision: "Modify", picks: [mod.name] };
  if (
    rows.length >= 2 &&
    !safe.length &&
    rows.every((r) => r.cells[0] === "Supported")
  )
    return { rows, decision: "Build", picks: [] };
  return { rows, decision: "Insufficient evidence", picks: [] };
}
