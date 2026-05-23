export const JEE = [
  ["January", "21 Jan 2026 Shift 1", "Moderate", [[89, 93.24], [101, 95], [158, 99], [224, 99.9]]],
  ["January", "21 Jan 2026 Shift 2", "Easy-ish", [[111, 93.24], [123, 95], [174, 99], [230, 99.9]]],
  ["January", "22 Jan 2026 Shift 2", "Tougher / boost", [[88, 93.24], [99, 95], [153, 99], [219, 99.9]]],
  ["January", "28 Jan 2026 Shift 2", "Very easy / brutal", [[185, 98], [205, 99], [235, 99.5], [265, 99.9]]],
  ["April", "2 Apr 2026 Shift 1", "Moderate-scoring", [[100, 90], [125, 95], [175, 99], [230, 99.9]]],
  ["April", "6 Apr 2026 Shift 1", "Toughest / boost", [[90, 90], [115, 95], [160, 99], [232, 99.9]]],
].map(([attempt, id, difficulty, pts]) => ({
  attempt,
  id,
  difficulty,
  points: pts.map(([marks, percentile]) => ({ marks, percentile })),
}));
