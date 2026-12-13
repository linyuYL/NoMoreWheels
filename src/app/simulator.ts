export function simulate(
  rows: { url: string; cells: string[] }[],
  required: boolean[],
  weights: number[],
): { url: string; score: number | null; conflict: boolean }[] {
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);

  return rows
    .map((row, index) => {
      let earnedWeight = 0;
      let conflict = false;

      for (let i = 0; i < row.cells.length; i++) {
        const cell = row.cells[i];
        const weight = weights[i] ?? 0;

        if (required[i] && cell === "Unsupported") {
          conflict = true;
        }

        if (cell === "Supported") {
          earnedWeight += weight;
        } else if (cell === "Partial") {
          earnedWeight += weight * 0.5;
        }
      }

      const score =
        totalWeight === 0
          ? null
          : Math.round((earnedWeight / totalWeight) * 100);

      return {
        url: row.url,
        score,
        conflict,
        index,
      };
    })
    .sort((a, b) => {
      if (a.conflict !== b.conflict) {
        return a.conflict ? 1 : -1;
      }

      if (a.score === null && b.score !== null) {
        return 1;
      }

      if (a.score !== null && b.score === null) {
        return -1;
      }

      if (a.score !== null && b.score !== null && a.score !== b.score) {
        return b.score - a.score;
      }

      return a.index - b.index;
    })
    .map(({ url, score, conflict }) => ({
      url,
      score,
      conflict,
    }));
}
