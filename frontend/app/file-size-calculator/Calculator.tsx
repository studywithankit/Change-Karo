"use client";
import { bounds, target } from "@/lib/student/limits";
import { useState } from "react";
export default function Calculator() {
  const [n, set] = useState("50"),
    [factor, unit] = useState(1000),
    [strict, toggle] = useState(true);
  let result: string;
  try {
    const { hi } = bounds({
      ...target,
      mode: strict ? "under" : "atMost",
      unit: factor > 1024 ? "MB" : "KB",
      binary: factor === 1024 || factor === 1048576,
      max: n,
    });
    result = hi.toLocaleString("en-US") + " bytes";
  } catch (e) {
    result = (e as Error).message;
  }
  return (
    <section className="st-card st-stack">
      <h2>Largest allowed file</h2>
      <div className="st-row">
        <label>
          Limit{" "}
          <input
            type="number"
            min="0"
            step="any"
            value={n}
            onChange={(e) => set(e.target.value)}
          />
        </label>
        <select
          aria-label="Unit"
          value={factor}
          onChange={(e) => unit(Number(e.target.value))}
        >
          {Object.entries({
            KB: 1000,
            KiB: 1024,
            MB: 1000000,
            MiB: 1048576,
          }).map(([k, f]) => (
            <option key={k} value={f}>
              {k}
            </option>
          ))}
        </select>
        <label>
          <input
            type="checkbox"
            checked={strict}
            onChange={(e) => toggle(e.target.checked)}
          />{" "}
          Strictly less than
        </label>
      </div>
      <output>{result}</output>
      <button onClick={() => window.print()}>Print checklist and scale</button>
    </section>
  );
}
