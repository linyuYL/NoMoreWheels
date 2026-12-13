import { useState } from "react";
import type { Report } from "./api/search/route";
import type { Need } from "../lib/decision";
import type { Proof } from "../lib/ai";
type Translate = (en: string, cn: string) => string;
function NebiusModelBadge({ proof: p }: { proof: Proof }) {
  return (
    <p>
      Powered by Nebius · {p.model} · {p.ms} ms · {p.rate ?? "unavailable"}{" "}
      tok/s · ↑ {p.input ?? "unavailable"} ↓ {p.output ?? "unavailable"}
    </p>
  );
}
export function Results({
  report: r,
  t,
  event,
  refine,
}: {
  report: Report;
  t: Translate;
  event: (name: string, feedback?: string, source?: string) => Promise<boolean>;
  refine: (needs: Need[]) => void;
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
    "live wallpaper": "动态壁纸",
    "idea validation": "创意验证",
    clipboard: "剪贴板",
  };
  const tr = (x: string) => t(x, labels[x] || x);
  const reasons: Record<string, string> = {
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
  const prompt =
    "Prototype the smallest workflow for " +
    r.needs
      .map((n) => n.term + (n.required ? " (required)" : " (optional)"))
      .join(", ") +
    ". Review licenses and evidence for " +
    r.rows.map((x) => x.url).join(", ") +
    ". Verify unknowns first, document gaps, then implement only missing features and test every requirement.";
  function download(json: boolean) {
    const md = [
      "# " + r.decision + " " + r.picks.join(", "),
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
          x.cells.map((c, i) => "- " + r.needs[i].term + " — " + c).join("\n"),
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
      {r.query === "idea validation" && <p>Well... this is awkward.</p>}
      <h2>
        {tr(r.decision)} {r.picks.join(" + ")}
      </h2>
      <div className="result-meta">
        <small>
          {r.cached && t("Cached result · ", "缓存结果 · ")}
          {Object.entries(r.status)
            .map(([k, v]) => k + " " + tr(v))
            .join(" · ")}{" "}
          · {t("Selected official excerpts", "精选官方摘录")}
        </small>
        {r.model.proof && <NebiusModelBadge proof={r.model.proof} />}
        {r.model.state !== "Nebius" && (
          <p>
            <small>
              {t(
                "Rule-based analysis · Nebius off or unavailable",
                "规则分析 · Nebius 已关闭或不可用",
              )}
            </small>
          </p>
        )}
      </div>
      <p className="result-reason">{reasons[r.decision]}</p>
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
              value={n.term}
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
          <button aria-expanded={choosing} onClick={() => choose(!choosing)}>
            + {t("Add", "添加")}
          </button>
        )}
        <button
          disabled={!needs[0]?.term.trim()}
          onClick={() => refine(needs.filter((n) => n.term.trim()))}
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
      {r.rows.length > 0 && (
        <>
          <h3>
            {t(
              "Requirement matrix · open a match to inspect its evidence",
              "需求矩阵 · 点击状态查看原文",
            )}
          </h3>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>{t("Feature", "功能")}</th>
                  {r.rows.map((x) => (
                    <th key={x.url}>
                      <a
                        target="_blank"
                        rel="noreferrer"
                        href={x.url}
                        onClick={() => event("solution_opened")}
                      >
                        {x.name} ↗
                      </a>
                      <small>
                        {x.source} {x.stars !== undefined && "★ " + x.stars}{" "}
                        {x.license} {x.updated}
                      </small>
                      {x.official && (
                        <a target="_blank" rel="noreferrer" href={x.official}>
                          {t("Website", "网站")} ↗
                        </a>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {r.needs.map((n, i) => (
                  <tr key={i}>
                    <th>
                      {tr(n.term)} {n.required ? "*" : ""}
                    </th>
                    {r.rows.map((x) => (
                      <td key={x.url} className={x.cells[i]}>
                        <details>
                          <summary>{tr(x.cells[i])}</summary>
                          <p>
                            {x.excerpt || t("No description", "暂无描述")}{" "}
                            {x.license}
                          </p>
                          <a href={x.url} target="_blank" rel="noreferrer">
                            {x.source} · {x.date} ↗
                          </a>
                          <button
                            onClick={() => feedback("incorrect", x.source)}
                          >
                            {t("Flag mismatch", "标记误判")}
                          </button>
                        </details>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            <small>
              {t(
                "Supported = explicit wording or recognized license. Partial = overlapping terms. Unknown = missing evidence. Unsupported = explicit conflict.",
                "支持表示原文命中或许可证符合。部分匹配表示部分词重合。未知表示缺少证据。不支持表示明确冲突。",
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
