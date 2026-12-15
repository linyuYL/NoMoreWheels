import { InteractiveMatrix } from "./InteractiveMatrix";
import { useState } from "react";
import {
  CheckCircle2,
  Compass,
  RefreshCw,
  SlidersHorizontal,
  ArrowDown,
  SearchX,
} from "lucide-react";
import type { Report } from "./api/search/route";
import type { Need } from "../lib/decision";
import type { Proof } from "../lib/ai";
type Translate = (en: string, cn: string) => string;
function ModelBadge({ proof: p }: { proof: Proof }) {
  return (
    <p>
      AI · {p.model} · {p.ms} ms · {p.rate ?? "unavailable"} tok/s · ↑{" "}
      {p.input ?? "unavailable"} ↓ {p.output ?? "unavailable"}
    </p>
  );
}
export function Results({
  report: r,
  t,
  event,
  refine,
  editQuery,
}: {
  report: Report;
  t: Translate;
  event: (name: string, feedback?: string, source?: string) => Promise<boolean>;
  refine: (needs: Need[]) => void;
  editQuery: () => void;
}) {
  const [needs, set] = useState(r.needs),
    [msg, notify] = useState("");
  const [choosing, choose] = useState(false);
  const presets = [
    "Free",
    "Open source",
    "Offline",
    "Windows",
    "macOS",
    "Linux",
    "Android",
    "Chinese",
  ];
  const labels: Record<string, string> = {
    Use: "直接使用",
    Combine: "组合使用",
    Modify: "二次开发",
    Build: "自行开发",
    "Close match": "接近匹配",
    "Potential matches": "潜在方案",
    "No matches": "未找到相关方案",
    "Need more detail": "请补充具体用途",
    "Search unavailable": "搜索服务暂不可用",
    "Conflicting requirements": "必选条件存在冲突",
    "Insufficient evidence": "证据不足",
    Supported: "支持",
    Partial: "部分匹配",
    Unknown: "未知",
    Unsupported: "不支持",
    Limited: "限流",
    Unavailable: "不可用",
    Timeout: "超时",
    Windows: "Windows",
    Chinese: "中文支持",
    Free: "免费",
    "Open source": "开源",
    Offline: "离线",
    "PDF editor": "PDF 编辑器",
    "video editor": "视频编辑器",
    "image editor": "图片编辑器",
    "audio editor": "音频编辑器",
    "screen recorder": "录屏工具",
    "note taking": "笔记工具",
    "task manager": "任务管理",
    "password manager": "密码管理器",
    "Beginner friendly": "适合新手",
    "No watermark": "无水印",
    Team: "团队使用",
    "Web based": "网页端",
    "live wallpaper": "动态壁纸",
    "idea validation": "创意验证",
    clipboard: "剪贴板",
  };
  const tr = (x: string) => t(x, Object.hasOwn(labels, x) ? labels[x] : x);
  const editable = needs.map((n) => {
    const term = n.term.trim();
    const key = Object.keys(labels).find((k) => labels[k] === term);
    return { ...n, term: key ?? term };
  });
  const changes =
    editable.length !== r.needs.length ||
    editable.some(
      (n, i) =>
        n.term !== r.needs[i].term || n.required !== r.needs[i].required,
    );
  const best = r.rows[0];
  const uncertain = [
    "Potential matches",
    "Close match",
    "Insufficient evidence",
    "Conflicting requirements",
  ].includes(r.decision);
  const gaps = r.needs.filter(
    (n, i) => n.required && best && best.cells[i] !== "Supported",
  );
  const relaxable = gaps.filter((n) => n !== r.needs[0]);
  const outage = r.decision === "Search unavailable";
  const ResultIcon = !best
    ? SearchX
    : r.decision === "Use"
      ? CheckCircle2
      : Compass;
  const count = r.rows.length;
  const title =
    r.decision === "Use" ? t("Best match", "最佳匹配") : tr(r.decision);
  const reasons: Record<string, string> = {
    "Close match": t(
      "Most requirements match. Verify the remaining items before choosing.",
      "大部分必选条件已匹配，请优先核对缺少证据的项目。",
    ),
    "Potential matches": t(
      "These candidates are worth checking. Open a matrix cell to read the source.",
      "这些候选值得进一步核对。点击矩阵中的状态可查看来源。",
    ),
    "Conflicting requirements": t(
      "A source explicitly rules out a required feature. Check the conflict before relaxing a requirement.",
      "来源明确指出有必选项不受支持，调整前请核对冲突。",
    ),
    "No matches": t(
      "Try a shorter category such as “PDF editor” or “screen recorder”. You can add filters afterwards.",
      "试试更短的类别词，如「PDF 编辑器」或「录屏工具」，找到候选后再加条件。",
    ),
    "Need more detail": t(
      "What should the software do? Try “edit a video” or “take notes”.",
      "想用软件做什么？试试「视频剪辑」或「记笔记」。",
    ),
    "Search unavailable": t(
      "No live source responded successfully. Try again shortly with the same requirements.",
      "所有在线来源均未能返回有效响应。可保留当前条件，稍后重试。",
    ),
    Use: t(
      "Every required item has a source match. Verify the details before adoption.",
      "每个必选项都有来源匹配，采用前请核对细节。",
    ),
    Combine: t(
      "Together these cover the required items. Test interoperability.",
      "两者合计覆盖必选项，需验证能否互通。",
    ),
    Modify: t(
      "An open project matches the core task but explicitly lacks a requirement. Check its license before extending.",
      "开源候选满足核心任务，但明确缺少一项需求。修改前请检查许可证。",
    ),
    Build: t(
      "Each shortlisted option conflicts with a requirement. Prototype the missing capability and check more sources.",
      "入围工具均与必选项冲突，建议先验证缺失能力并扩大检索。",
    ),
    "Insufficient evidence": r.rows.length
      ? t(
          "Check unknown or partial matches in the original sources, or adjust requirements.",
          "请到原始来源核对未知或部分匹配的功能，或调整需求。",
        )
      : t(
          "No verified match. Try a specific tool category or English keywords.",
          "没有核实到匹配项，请尝试具体工具类别或英文关键词。",
        ),
  };
  const subject = r.title ? tr(r.title) : tr(r.needs[0]?.term ?? "");
  const prompt =
    (subject ? "Project: " + subject + "\n" : "") +
    "Prototype the smallest workflow for " +
    r.needs
      .map((n) => n.term + (n.required ? " (required)" : " (optional)"))
      .join(", ") +
    ". Review licenses and evidence for " +
    r.rows.map((x) => x.url).join(", ") +
    ". Verify unknowns first, document gaps, then implement only missing features and test every requirement.";
  function download(json: boolean) {
    const md = [
      "# " + subject,
      title + " " + r.picks.join(", "),
      reasons[r.decision],
      ...r.rows.map(
        (x) =>
          "## " +
          x.name +
          "\n" +
          x.url +
          " · " +
          x.date +
          "\n" +
          x.excerpt +
          "\n" +
          x.cells
            .map(
              (c, i) =>
                "- " +
                r.needs[i].term +
                " — " +
                c +
                (x.quotes?.[i] ? " · “" + x.quotes[i] + "”" : ""),
            )
            .join("\n"),
      ),
      prompt,
    ].join("\n\n");
    const url = URL.createObjectURL(
      new Blob([json ? JSON.stringify(r, null, 2) : md], {
        type: "text/plain",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "NoMoreWheels." + (json ? "json" : "md");
    a.click();
    URL.revokeObjectURL(url);
    event("report_exported");
  }
  async function feedback(value: string, source?: string) {
    notify(
      (await event("feedback_submitted", value, source))
        ? t("Feedback received", "已收到反馈")
        : t("Please retry", "请重试"),
    );
  }
  return (
    <article>
      <div className="verdict" data-state={r.decision}>
        {subject && (
          <p className="intent">
            {t("Looking for", "需求理解")} · <strong>{subject}</strong>
          </p>
        )}
        <div className="verdict-label">
          <ResultIcon />
          {title}
          {count > 0 && (
            <span>
              {t(
                count === 1 ? "1 candidate" : count + " candidates",
                count + " 个候选方案",
              )}
            </span>
          )}
        </div>
        <h2>
          {r.picks.join(" + ") ||
            (best
              ? t("Compare options for ", "对比方案 · ") + tr(r.needs[0].term)
              : outage
                ? t("Try again in a moment", "稍后再试")
                : t("Try a different search", "换个说法试试"))}
        </h2>
        {uncertain && best && gaps.length > 0 && (
          <div className="gaps">
            <strong>
              {r.picks.length ? t("Still to check", "待核对") : best.name}
            </strong>
            {gaps.map((n) => (
              <span key={n.term}>
                {tr(n.term)} · {tr(best.cells[r.needs.indexOf(n)])}
              </span>
            ))}
          </div>
        )}
        {!best && <p>{reasons[r.decision]}</p>}
        <div className="result-actions">
          {best && (
            <a href="#comparison">
              <ArrowDown />
              {t("Compare", "查看对比")}
            </a>
          )}
          {uncertain && !changes && relaxable.length > 0 && (
            <button
              onClick={() =>
                refine(
                  r.needs.map((n) =>
                    relaxable.includes(n) ? { ...n, required: false } : n,
                  ),
                )
              }
            >
              <SlidersHorizontal />
              {t("Make optional", "改为可选")} ·{" "}
              {relaxable.map((n) => tr(n.term)).join(" / ")}
            </button>
          )}
          {!best && (
            <button onClick={editQuery}>
              {t("Edit search", "修改搜索词")}
            </button>
          )}
          {!changes && (r.offline || (!best && r.query)) && (
            <button onClick={() => refine(r.needs)}>
              <RefreshCw />
              {t("Retry sources", "重试在线来源")}
            </button>
          )}
        </div>
      </div>
      <div className="result-meta">
        {r.offline && best && (
          <p>
            {t(
              "Live sources unavailable. Showing saved official excerpts only.",
              "在线来源暂不可用，当前仅显示已保存的官方资料。",
            )}
          </p>
        )}
        {r.query && (
          <p>
            {t("Search terms", "检索词")} ·{" "}
            {[r.query, r.fallback].filter(Boolean).join(" / ")}
          </p>
        )}
        <small>
          {r.cached && t("Cached result · ", "缓存结果 · ")}
          {Object.entries(r.status)
            .map(([k, v]) => k + " " + tr(v))
            .join(" · ")}{" "}
          {r.rows.some((x) => x.source === "Official") &&
            t(" · Official excerpts", " · 官方摘录")}
        </small>
        {r.model.proof && <ModelBadge proof={r.model.proof} />}
        {r.evidence?.proof && (
          <small>
            {t("AI evidence review", "AI 原文核对")} ·{" "}
            {r.rows.reduce((n, x) => n + Object.keys(x.quotes ?? {}).length, 0)}{" "}
            {t("cited matches", "项附原文的匹配")}
          </small>
        )}
        {r.evidence?.state === "Unavailable" && (
          <small>
            {t(
              "Evidence review unavailable. Showing keyword matches.",
              "原文核对暂不可用，显示关键词匹配。",
            )}
          </small>
        )}
        {(r.model.state === "Budget" || r.evidence?.state === "Budget") && (
          <small>
            {t(
              "Credit guard active. Remaining analysis uses local rules.",
              "已启用额度保护，后续分析使用本地规则。",
            )}
          </small>
        )}
        {(r.model.state === "Limited" || r.evidence?.state === "Limited") && (
          <small>
            {t(
              "AI rate limit reached. Using local matching. Try again later.",
              "AI 请求已限流，当前使用本地匹配，请稍后重试。",
            )}
          </small>
        )}
        {!!r.model.data?.constraints?.length && (
          <details>
            <summary>
              {t("How requirements were interpreted", "查看需求拆解依据")}
            </summary>
            {r.model.data.constraints.map(({ term, priority, source }, i) => (
              <p key={i}>
                {priority === "required"
                  ? t("Required", "必选")
                  : t("Optional", "可选")}{" "}
                · {tr(term)} ← “{source}”
              </p>
            ))}
          </details>
        )}
        {r.model.state === "Unavailable" && (
          <p>
            <small>
              {t(
                "AI unavailable. Using keyword analysis.",
                "AI 暂不可用，已切换到关键词解析。",
              )}
            </small>
          </p>
        )}
      </div>
      {best && <p className="result-reason">{reasons[r.decision]}</p>}
      {r.needs.length > 0 && (
        <>
          <h3>
            {t("Requirements", "需求条件")} ·{" "}
            {t("Checked = required", "勾选为必选")}
          </h3>
          <div className="tags">
            {needs.map((n, i) => (
              <div className="requirement" key={i}>
                <input
                  type="checkbox"
                  aria-label={t("Required: ", "必选 ") + tr(n.term)}
                  checked={n.required}
                  disabled={!i}
                  onChange={() =>
                    set(
                      needs.map((v, j) =>
                        i === j ? { ...v, required: !v.required } : v,
                      ),
                    )
                  }
                />
                <input
                  aria-label={tr(n.term)}
                  value={tr(n.term)}
                  maxLength={65}
                  style={{ width: Math.min(24, n.term.length + 3) + "ch" }}
                  onChange={(e) =>
                    set(
                      needs.map((v, j) =>
                        i === j ? { ...v, term: e.target.value } : v,
                      ),
                    )
                  }
                />
                <button
                  className="remove-tag"
                  aria-label={t("Remove ", "移除 ") + tr(n.term)}
                  onClick={() =>
                    set(
                      needs
                        .filter((_, j) => j !== i)
                        .map((v, j) => (j ? v : { ...v, required: true })),
                    )
                  }
                >
                  ×
                </button>
              </div>
            ))}
            {needs.length < 20 && (
              <button
                aria-expanded={choosing}
                onClick={() => choose(!choosing)}
              >
                + {t("Add", "添加")}
              </button>
            )}
            <button
              disabled={!needs[0]?.term.trim()}
              onClick={() => refine(editable.filter((n) => n.term))}
            >
              {t("Search again", "重新检索")} ↗
            </button>
          </div>
          {choosing && needs.length < 20 && (
            <div className="presets">
              {presets.map((term) => {
                const selected = needs.some(
                  (n) =>
                    n.term.trim().toLowerCase() === term.toLowerCase() ||
                    n.term.trim() === labels[term],
                );
                return (
                  <button
                    key={term}
                    disabled={selected}
                    onClick={() => set([...needs, { term, required: true }])}
                  >
                    {selected ? "✓ " : "+ "}
                    {tr(term)}
                  </button>
                );
              })}
              <button
                onClick={() => {
                  set([...needs, { term: "", required: true }]);
                  choose(false);
                }}
              >
                + {t("Custom", "自定义")}
              </button>
            </div>
          )}
        </>
      )}
      {r.rows.length > 0 && (
        <>
          <h3 id="comparison">
            {t(
              "Requirement matrix · open a match to inspect its evidence",
              "需求矩阵 · 点击状态查看原文",
            )}
          </h3>
          <InteractiveMatrix
            report={r}
            t={t}
            translateTerm={tr}
            onOpen={() => event("solution_opened")}
            onFlag={(source) => feedback("incorrect", source)}
          />
          <p>
            <small>
              {t(
                "Supported = direct or semantic evidence or recognized license. Partial = overlapping terms. Unknown = missing evidence. Unsupported = explicit conflict.",
                "支持表示原文直接命中、语义匹配或许可证符合。部分匹配表示部分词重合。未知表示缺少证据。不支持表示明确冲突。",
              )}
            </small>
          </p>
        </>
      )}
      <div className="tags">
        <button onClick={() => download(false)}>↓ Markdown</button>
        <button onClick={() => download(true)}>↓ JSON</button>
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(prompt);
              notify(t("Copied", "已复制"));
              event("prompt_copied");
            } catch {
              notify(t("Clipboard unavailable", "无法访问剪贴板"));
            }
          }}
        >
          {t("Copy build prompt", "复制开发提示词")}
        </button>
        <button onClick={() => feedback("helpful")}>
          {t("Helpful", "有帮助")}
        </button>
        <button onClick={() => feedback("irrelevant")}>
          {t("Off target", "不相关")}
        </button>
      </div>
      <p role="status">{msg}</p>
    </article>
  );
}
