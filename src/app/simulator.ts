export function simulate(
  rows: { url: string; cells: string[] }[],
  required: boolean[],
  weights: number[],
) {
  const total = weights.reduce((a, b) => a + b, 0);
  return rows
    .map(({ url, cells }) => {
      const points = weights.reduce(
        (sum, w, i) =>
          sum +
          w * (cells[i] === "Supported" ? 1 : cells[i] === "Partial" ? 0.5 : 0),
        0,
      );
      return {
        url,
        score: total ? Math.round((points * 100) / total) : null,
        conflict: cells.some((s, i) => required[i] && s === "Unsupported"),
      };
    })
    .sort(
      (a, b) =>
        Number(a.conflict) - Number(b.conflict) ||
        (b.score ?? 0) - (a.score ?? 0),
    );
}
