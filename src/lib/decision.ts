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
  [/pdf.*(edit|编辑)|(?:编辑|edit).*pdf/i, "PDF editor"],
  [
    /video edit|edit(?:ing)? (?:(?:my|a|the) )?videos?|视频剪辑|剪辑视频|视频编辑|剪视频|编辑视频/i,
    "video editor",
  ],
  [
    /(?:photo|image) edit|edit(?:ing)? (?:photos?|images?)|修图|图片编辑|图像编辑/i,
    "image editor",
  ],
  [/audio edit|edit(?:ing)? audio|音频编辑|音频剪辑/i, "audio editor"],
  [
    /screen record|record(?:ing)? (?:the |my )?screen|录屏|屏幕录制/i,
    "screen recorder",
  ],
  [/note[ -]?taking|take notes|notes? app|笔记/i, "note taking"],
  [/task manag|to[ -]?do list|任务管理|待办/i, "task manager"],
  [/password manag|密码管理/i, "password manager"],
  [/\bocr\b|文字识别|图片转文字|提取.*文字/i, "OCR"],
  [/剪贴板|clipboard/i, "clipboard"],
  [/wallpaper|桌面美化|壁纸/i, "live wallpaper"],
  [/\bdock\b|程序坞/i, "dock"],
  [/widgets?|小组件/i, "widgets"],
  [/auto.hide|自动隐藏/i, "auto-hide"],
  [/论文|research paper/i, "research paper"],
  [/复现|reproduc/i, "reproducibility"],
  [/助手|assistant/i, "assistant"],
  [/checklist|清单/i, "checklist"],
  [/机器人|机械臂|robot/i, "robot dataset"],
  [/数据质量|data quality|机器人.*异常/i, "data quality"],
  [/掉帧|frame drop/i, "frame drop"],
  [/时间同步|时间不同步|time sync/i, "time sync"],
  [/新闻|news/i, "news"],
  [/摘要|summar/i, "summarizer"],
  [/每日|daily/i, "daily"],
  [/github.*(search|搜索)|搜索.*github/i, "GitHub repository search"],
  [/跨设备|cross.device|sync|同步/i, "sync"],
];
const constraints: [RegExp, string][] = [
  [/\bfree\b|免费|不付费|不要付费/i, "Free"],
  [/^(?!.*(?:不付费|不要付费)).*(?:付费|paid only)/i, "Paid"],
  [/open.source|开源/i, "Open source"],
  [/windows|win1[01]/i, "Windows"],
  [/linux/i, "Linux"],
  [/\bmac(?:os)?\b/i, "macOS"],
  [/android|安卓/i, "Android"],
  [/离线|本地|offline|local\b/i, "Offline"],
  [/cloud|云端/i, "Cloud"],
  [/隐私|private/i, "Private"],
  [/中文|chinese/i, "Chinese"],
  [/beginners?|新手|入门/i, "Beginner friendly"],
  [/no watermark|without (?:a )?watermark|无水印/i, "No watermark"],
  [/\bteams?\b|团队/i, "Team"],
];
export function parse(q: string) {
  const budget =
    /token|令牌|大模型|llm/i.test(q) &&
    /cost|money|spend|cheap|budget|afford|省钱|预算|成本|费用|便宜|花钱/i.test(
      q,
    );
  const features = topics
    .filter(([pattern]) => pattern.test(q))
    .map(([, term]) => term);
  const limits = constraints
    .filter(([pattern]) => pattern.test(q))
    .map(([, term]) => term);
  if (budget) {
    if (!features.length) features.push("LLM cost optimization");
    limits.push("Low token cost");
  }
  if (
    /复制|粘贴|copy|paste/i.test(q) &&
    /手机|phone|device/i.test(q) &&
    !features.includes("clipboard")
  ) {
    features.unshift("clipboard");
    if (!features.includes("sync")) features.push("sync");
  }
  const words =
    q
      .toLowerCase()
      .replace(
        /我想要?|帮我|请问|推荐|寻找|找|一款|一个|可以|需要|免费|开源|离线|本地|适合|新手|软件|工具|应用|的|替代品?|支持中文|中文|安卓|团队/g,
        " ",
      )
      .replace(/open[- ]source|for beginners?|alternative(?:s)? to/g, " ")
      .match(/[a-z0-9+#]{2,}|[\u4e00-\u9fff]{2,}/g)
      ?.filter(
        (w) =>
          !"an and the that with for my need want please help me to build find tool software open source free windows app something anything some can you paid only offline local is it a looking best recommend good simple easy use like which could would alternatives alternative linux macos mac android team teams beginner beginners chinese private cloud create get make lets allows"
            .split(" ")
            .includes(w),
      ) ?? [];
  if (!features.length) {
    const name = words
      .join(" ")
      .split(/\s+(?:but|don|without|because|however|while|who|which)\b/)[0]
      .trim();
    if (/替代|alternative/i.test(q))
      features.push(name ? name.slice(0, 53) + " alternative" : "alternatives");
    else if (name)
      features.push(
        name.length <= 65
          ? name
          : name
              .slice(0, 66)
              .replace(/\s+\S*$/, "")
              .slice(0, 65),
      );
  }
  return {
    intent: /build|开发|创意/i.test(q)
      ? "Validate"
      : /替代|alternative/i.test(q)
        ? "Alternatives"
        : "Find",
    features,
    needs: [...new Set([...features, ...limits])].map((term) => ({
      term,
      required:
        term === features[0] ||
        !new RegExp("(?:optional|可选)[:： ]*" + escapeRegex(term), "i").test(
          q,
        ),
    })),
  };
}
function escapeRegex(s: string) {
  return s.replace(/[.*+?^$()|[\]\\]/g, "\\$&");
}
const aliases: Record<string, string> = {
  "LLM cost optimization":
    "(?:llm|token|inference|ai)[ -]cost(?:s| optimization| reduction)?|token (?:saving|optimization)|reduce (?:your )?token usage",
  "Low token cost":
    "low[ -]cost inference|cheap(?:er)? (?:llm|inference)|reduce[sd]? (?:your )?(?:llm|token|inference) costs?",
  "Web based": "web[ -]based|in[ -]browser|web app|no installation",
  assistant: "assistant|copilot|agent",
  "Open source": "open[ -]source",
  "PDF editor": "pdf[ -]edit(?:or|ing)|edit(?:ing)? (?:a )?pdf",
  "video editor": "video[ -]edit(?:or|ing)|edit(?:ing)? videos?",
  "image editor":
    "(?:image|photo)[ -]edit(?:or|ing)|edit(?:ing)? (?:images?|photos?)",
  "audio editor": "audio[ -]edit(?:or|ing)|edit(?:ing)? audio",
  "screen recorder":
    "screen[ -]record(?:ing|er)|record(?:ing)? (?:your |the )?screen|screencast(?:ing)?|video recording.{0,140}window captures",
  "note taking": "note[ -]?taking|take notes|notes? app",
  "task manager": "task manag(?:er|ement)|to[ -]?do list",
  "Beginner friendly":
    "beginner[ -]friendly|for beginners|easy to (?:learn|use)|quick to learn",
  "No watermark":
    "no watermarks?|without (?:subscriptions, |a )?watermarks?|watermark[ -]free",
  macOS: "mac(?:os| os)?",
  "live wallpaper": "(?:live|animated|dynamic) (?:desktop )?wallpaper",
  Offline: "offline|runs? locally",
  Free: "(?<!-)free(?![ -](?:trial|tier|plan|version|sample|demo|to self-host))",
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
  const pattern = Object.hasOwn(aliases, term)
    ? aliases[term]
    : escapeRegex(term);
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
  if (
    !constraints.some(([, name]) => name === term) &&
    new RegExp(match, "iu").test(c.name.split("/").pop()!.replace(/[-_]/g, " "))
  )
    return "Partial";
  if (
    term === "Free" &&
    /\bfree[ -](trial|tier|plan|version|sample|demo|to self-host)/i.test(
      evidence,
    )
  )
    return "Partial";
  if (
    term.split(" ").length > 1 &&
    term
      .split(" ")
      .some(
        (w) =>
          w.length >= 3 &&
          !/^(editor|manager|taking|data|live|repository|search|research|alternative|recorder|validation|quality|dataset)$/i.test(
            w,
          ) &&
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
      const confirmed = cells.filter(
        (s, i) => needs[i].required && s === "Supported",
      ).length;
      const conflict = cells.some(
        (s, i) => needs[i].required && s === "Unsupported",
      );
      return { ...item, cells, score, confirmed, conflict };
    })
    .filter((r) => ["Supported", "Partial"].includes(r.cells[0]))
    .sort(
      (a, b) =>
        Number(a.conflict) - Number(b.conflict) ||
        Number(b.cells[0] === "Supported") -
          Number(a.cells[0] === "Supported") ||
        b.confirmed - a.confirmed ||
        b.score - a.score ||
        Number(b.source === "Official") - Number(a.source === "Official"),
    )
    .slice(0, 5);
  const covers = (set: typeof rows) =>
    needs.every(
      (n, i) => !n.required || set.some((r) => r.cells[i] === "Supported"),
    );
  const safe = rows.filter((r) => !r.conflict);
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
  if (safe.length) {
    const best = safe[0];
    const close =
      best.cells[0] === "Supported" &&
      best.confirmed > needs.filter((n) => n.required).length / 2;
    return {
      rows,
      decision: close ? "Close match" : "Potential matches",
      picks: close ? [best.name] : [],
    };
  }
  if (mod) return { rows, decision: "Modify", picks: [mod.name] };
  if (rows.length >= 2 && rows.every((r) => r.cells[0] === "Supported"))
    return { rows, decision: "Build", picks: [] };
  return {
    rows,
    decision: rows.length ? "Conflicting requirements" : "No matches",
    picks: [],
  };
}
