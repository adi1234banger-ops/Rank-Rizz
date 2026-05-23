import { BITS } from "../data/bitsat.js";
import { COMEDK } from "../data/comedk.js";
import { JEE } from "../data/jee.js";
import { VITEEE } from "../data/viteee.js";

const clamp = (value, min, max) => Math.min(Math.max(value, min), max);

const band = (ranges, value, fallback = "---") =>
  ranges.find(([min, max]) => value >= min && value <= max)?.[2] || fallback;

const rankFromPercentile = (percentile) =>
  (Math.round(((100 - percentile) / 100) * 1300000) + 1).toLocaleString("en-IN");

function interpolatePercentile(marks, points) {
  const pts = [...points].sort((a, b) => a.marks - b.marks);

  if (marks <= pts[0].marks) {
    return clamp(
      pts[0].percentile - ((pts[0].marks - marks) / Math.max(pts[0].marks, 1)) * 18,
      0,
      pts[0].percentile,
    );
  }

  for (let i = 0; i < pts.length - 1; i += 1) {
    if (marks >= pts[i].marks && marks <= pts[i + 1].marks) {
      const ratio = (marks - pts[i].marks) / (pts[i + 1].marks - pts[i].marks);
      return pts[i].percentile + ratio * (pts[i + 1].percentile - pts[i].percentile);
    }
  }

  const last = pts[pts.length - 1];
  return clamp(
    last.percentile + ((marks - last.marks) / Math.max(300 - last.marks, 1)) * (100 - last.percentile),
    last.percentile,
    100,
  );
}

function zoneFromPercentile(percentile) {
  if (percentile >= 99.7) return "Top NIT / IIIT premium branch zone";
  if (percentile >= 99.2) return "Great NIT / IIIT options possible";
  if (percentile >= 98.5) return "NIT / IIIT options alive";
  if (percentile >= 97) return "Newer NIT / IIIT / GFTI zone";
  if (percentile >= 95) return "GFTI + state counselling zone";
  if (percentile >= 90) return "State/private backup zone";
  return "Private/state backup strongly needed";
}

export function predictJee(marks, shiftId, hopium) {
  if (Number.isNaN(marks)) return null;

  const shift = JEE.find((item) => item.id === shiftId) || JEE[0];
  const raw = interpolatePercentile(marks, shift.points);
  const swing = raw >= 99 ? 0.18 : raw >= 95 ? 0.55 : 1.15;
  const adjusted = clamp(raw + ((hopium - 50) / 50) * swing, 0, 99.995);
  const delta = (adjusted - raw).toFixed(2);

  return {
    a: rankFromPercentile(adjusted),
    b: `${adjusted >= 99 ? adjusted.toFixed(3) : adjusted.toFixed(2)} %ile`,
    c: zoneFromPercentile(adjusted),
    note: `${shift.id} \u2022 ${shift.difficulty}. Raw: ${raw.toFixed(2)} %ile. Hopium: ${
      delta >= 0 ? "+" : ""
    }${delta} %ile.`,
  };
}

export function predictBitsat(score, hopium) {
  if (Number.isNaN(score)) return null;

  const adjusted = clamp(score + Math.round(((hopium - 50) / 50) * 10), 0, 390);
  const options = BITS.map((item) => ({ ...item, diff: adjusted - item.cutoff }));
  const closest = [...options].sort((a, b) => {
    const distance = Math.abs(a.diff) - Math.abs(b.diff);
    return distance || b.cutoff - a.cutoff;
  })[0];
  const safeOptions = options
    .filter((item) => item.diff >= 8)
    .sort((a, b) => b.cutoff - a.cutoff)
    .slice(0, 3);
  const reachOptions = options
    .filter((item) => item.diff < 0 && item.diff >= -12)
    .sort((a, b) => Math.abs(a.diff) - Math.abs(b.diff))
    .slice(0, 2);
  const best = closest.diff >= 0 || Math.abs(closest.diff) <= 35 ? closest : null;
  const chance = best
    ? best.diff >= 20
      ? "Safe"
      : best.diff >= 8
        ? "Likely"
        : best.diff >= 0
          ? "Borderline"
          : best.diff >= -12
            ? "Reach"
            : "Low"
    : "Low";
  const safeText = safeOptions.length
    ? `Safer: ${safeOptions.map((item) => `${item.campus} ${item.branch}`).join(", ")}.`
    : "No safe listed option at this score.";
  const reachText = reachOptions.length
    ? ` Reach: ${reachOptions.map((item) => `${item.campus} ${item.branch}`).join(", ")}.`
    : "";

  return {
    a: chance,
    b: best ? `${best.campus} ${best.branch}` : "No close match",
    c: best ? `${best.diff >= 0 ? `${best.diff} above` : `${Math.abs(best.diff)} below`} cutoff` : "Try lower options",
    note: `Raw: ${score}. Matching score after hopium: ${adjusted}. ${safeText}${reachText}`,
  };
}

export function predictComedk(marks, shift, hopium) {
  if (Number.isNaN(marks)) return null;

  const shiftBoost = shift === "Shift 2" ? 3 : 0;
  const hopiumBoost = Math.round(((hopium - 50) / 50) * 5);
  const adjusted = clamp(marks + shiftBoost + hopiumBoost, 0, 180);
  const rank = band(COMEDK, adjusted, adjusted >= 180 ? "1-10" : "48000+");
  const zone =
    adjusted >= 150
      ? "Top Bangalore college zone"
      : adjusted >= 120
        ? "Strong options zone"
        : adjusted >= 90
          ? "Good options, branch matters"
          : adjusted >= 60
            ? "Mid-tier zone"
            : "Backup zone";

  return {
    a: rank,
    b: `${adjusted} / 180 used`,
    c: zone,
    note: `${shift}. Raw: ${marks}. Shift boost: +${shiftBoost}. Hopium: ${
      hopiumBoost >= 0 ? "+" : ""
    }${hopiumBoost}.`,
  };
}

export function predictViteee(score, hopium) {
  if (Number.isNaN(score)) return null;

  const hopiumBoost = Math.round(((hopium - 50) / 50) * 15);
  const adjusted = clamp(score + hopiumBoost, 0, 500);
  const rank = band(VITEEE, adjusted, "85000+");
  const zone =
    adjusted >= 400
      ? "Top VIT rank zone"
      : adjusted >= 350
        ? "Very good VIT zone"
        : adjusted >= 300
          ? "Good options zone"
          : adjusted >= 250
            ? "Mid category zone"
            : "Backup campus/branch zone";

  return {
    a: rank,
    b: `${adjusted} / 500 used`,
    c: zone,
    note: `Raw: ${score}. Hopium: ${hopiumBoost >= 0 ? "+" : ""}${hopiumBoost}. VIT rank is expected, not official.`,
  };
}
