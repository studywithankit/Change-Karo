const fields = {
  query: ["query", "queries", "top queries", "keyword"],
  page: ["page", "pages", "top pages", "url", "landing page"],
  device: ["device", "devices", "device category"],
  country: ["country", "countries"],
  date: ["date", "day"],
  source: ["source", "referrer", "session source", "session source / medium"],
  clicks: ["clicks", "organic clicks"],
  impressions: ["impressions"],
  position: ["position", "average position", "avg. position"],
  sessions: ["sessions", "visits"],
};
function parseCSV(source) {
  const text = source.replace(/^\uFEFF/, "").trim();
  const sep = text.split(/\r?\n/)[0].includes("\t")
    ? "\t"
    : text.split(/\r?\n/)[0].includes(";")
      ? ";"
      : ",";
  let rows = [],
    row = [],
    v = "",
    quoted = false;
  for (let i = 0; i <= text.length; i++) {
    const c = text[i] ?? "\n";
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        v += '"';
        i++;
      } else quoted = !quoted;
    } else if (!quoted && (c === sep || c === "\n")) {
      row.push(v.trim());
      v = "";
      if (c === "\n") {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else if (c !== "\r") v += c;
  }
  if (quoted || rows.length < 2)
    throw Error("Check CSV quotes, header and data rows.");
  const header = rows.shift().map((s) => s.toLowerCase());
  const keys = header.map((h) =>
    Object.keys(fields).find((k) => fields[k].includes(h)),
  );
  if (
    !(keys.includes("clicks") && keys.includes("impressions")) &&
    !(keys.includes("source") && keys.includes("sessions"))
  )
    throw Error("Use Clicks and Impressions, or Source and Sessions.");
  return rows.map((r, i) => {
    if (r.length !== keys.length)
      throw Error("Column mismatch at row " + (i + 2));
    const o = {};
    keys.forEach((k, j) => {
      if (!k) return;
      let val = r[j];
      if (["clicks", "impressions", "position", "sessions"].includes(k)) {
        if (k === "position" && ["", "-", "—", "N/A", "~"].includes(val))
          val = null;
        else {
          if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(val))
            throw Error("Check numeric format at row " + (i + 2));
          val = Number(val.replaceAll(",", ""));
          if (k === "position" && !val) val = null;
        }
      }
      if (k === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(val))
        throw Error("Use YYYY-MM-DD dates.");
      o[k] = val;
    });
    return o;
  });
}
function group(rows, key) {
  const map = new Map();
  for (const r of rows) {
    const name = r[key] || "All rows";
    if (!map.has(name)) map.set(name, { name, c: 0, i: 0, w: 0, n: 0, s: 0 });
    const a = map.get(name);
    a.c += r.clicks || 0;
    a.i += r.impressions || 0;
    a.s += r.sessions || 0;
    if (r.position > 0 && r.impressions) {
      a.w += r.position * r.impressions;
      a.n += r.impressions;
    }
  }
  return [...map.values()]
    .map((a) => ({
      ...a,
      ctr: a.i ? (100 * a.c) / a.i : null,
      pos: a.n ? a.w / a.n : null,
    }))
    .sort((a, b) => b.c - a.c || b.i - a.i);
}
const bands = [
  "1",
  "2–3",
  "4–10",
  "11–20",
  "21–50",
  "51–100",
  "Beyond 100",
  "Unknown or insufficient data",
];
function band(p) {
  return p == null
    ? 7
    : [1, 3, 10, 20, 50, 100, Infinity].findIndex((n) => p <= n);
}
function overlaps(rows) {
  const map = new Map();
  for (const { query, page, impressions } of rows)
    if (query && page && impressions) {
      const k = query.trim().toLowerCase();
      if (!map.has(k)) map.set(k, new Set());
      map.get(k).add(page.split(/[?#]/)[0]);
    }
  return [...map]
    .filter(([, v]) => v.size > 1)
    .map(([k, v]) => [k, [...v].join(" · ")]);
}
function changes(current, previous) {
  const old = new Map(group(previous, "page").map((a) => [a.name, a.i]));
  return group(current, "page")
    .filter((a) => old.has(a.name))
    .map((a) => [a.name, a.i - old.get(a.name)])
    .sort((a, b) => b[1] - a[1]);
}
if (typeof module !== "undefined")
  module.exports = { parseCSV, group, band, overlaps, changes };
else {
  const el = (id) => document.getElementById(id),
    root = el("report");
  const node = (parent, tag, value) => {
    let n = document.createElement(tag);
    n.textContent = value ?? "";
    parent.append(n);
    return n;
  };
  let current = [],
    previous = [],
    version = 0;
  function table(title, cols, rows) {
    const s = node(root, "section");
    node(s, "h2", title + " · " + rows.length);
    const t = node(s, "table"),
      h = node(t, "tr");
    cols.forEach((c) => node(h, "th", c));
    let i = 0;
    const button = node(s, "button", "Show more");
    button.onclick = () => {
      for (const row of rows.slice(i, i + 50)) {
        const tr = node(t, "tr");
        row.forEach((v) => node(tr, "td", v));
      }
      i += 50;
      button.hidden = i >= rows.length;
    };
    button.click();
  }
  const f = (n) => (n == null ? "—" : n.toFixed(2));
  function show() {
    root.replaceChildren();
    if (!current.length) {
      root.textContent = "Choose an exported CSV to start.";
      return;
    }
    const has = (k) => k in current[0],
      val = (k) => (el(k).disabled ? "" : el(k).value);
    const shared = (r) =>
      (!val("country") || val("country") === r.country) &&
      (!val("device") || val("device") === r.device) &&
      (!val("page") ||
        r.page.toLowerCase().includes(val("page").toLowerCase()));
    const rows = current.filter(
      (r) =>
        shared(r) &&
        (!val("from") || r.date >= val("from")) &&
        (!val("to") || r.date <= val("to")),
    );
    if (!rows.length) {
      root.textContent = "No matching rows.";
      return;
    }
    if (has("source")) {
      const ai = rows.filter((r) =>
        /(^|[./\s])(chatgpt\.com|chat\.openai\.com|perplexity\.ai|claude\.ai|copilot\.microsoft\.com|gemini\.google\.com)(?=[:/?\s]|$)/i.test(
          r.source,
        ),
      );
      table(
        "Identifiable AI referrals",
        ["Source", has("sessions") ? "Sessions" : "Clicks"],
        group(ai, "source").map((a) => [a.name, has("sessions") ? a.s : a.c]),
      );
      if (!has("clicks")) return;
    }
    const a = group(rows)[0];
    for (const v of [
      a.c + " clicks",
      a.i + " impressions",
      f(a.ctr) + "% CTR",
      f(a.pos) + " average position",
    ])
      node(root, "strong", v);
    const metrics = (title, list) =>
      table(
        title,
        ["Dimension", "Clicks", "Impressions", "CTR %", "Avg position"],
        list.map((a) => [a.name, a.c, a.i, f(a.ctr), f(a.pos)]),
      );
    for (const key of ["page", "query", "country", "device"])
      if (has(key))
        metrics(
          {
            page: "Top pages",
            query: "Top queries",
            country: "Countries",
            device: "Devices including mobile",
          }[key],
          group(rows, key),
        );
    if (has("query")) {
      const q = group(rows, "query");
      table(
        "Average positions by query",
        ["Band (upper bound inclusive)", "Queries"],
        bands.map((s, i) => [s, q.filter((a) => band(a.pos) === i).length]),
      );
      metrics(
        "Near page one · review intent",
        q.filter((a) => band(a.pos) === 3),
      );
      metrics(
        "CTR below your threshold",
        q
          .filter((a) => a.i && a.ctr < Number(val("threshold")))
          .sort((a, b) => b.i - a.i),
      );
    }
    if (has("query") && has("page"))
      table(
        "Multiple landing pages · inspect intent",
        ["Query", "Pages"],
        overlaps(rows),
      );
    else node(root, "p", "Overlap review requires Query and Page together.");
    if (previous.length && has("page")) {
      const diff = changes(rows, previous.filter(shared));
      table(
        "Gaining visibility",
        ["Page", "Impression change"],
        diff.filter((r) => r[1] > 0),
      );
      table(
        "Declining visibility · review queue",
        ["Page", "Impression change"],
        diff.filter((r) => r[1] < 0).reverse(),
      );
    }
  }
  async function load() {
    const token = ++version;
    current = [];
    previous = [];
    root.replaceChildren();
    try {
      const read = async (id) =>
        el(id).files[0] ? parseCSV(await el(id).files[0].text()) : [];
      const [a, b] = await Promise.all([read("current"), read("previous")]);
      if (token !== version) return;
      if (
        a.length &&
        b.length &&
        Object.keys(a[0]).sort().join() !== Object.keys(b[0]).sort().join()
      )
        throw Error("Match both export schemas first.");
      current = a;
      previous = b;
      for (const k of ["country", "device"]) {
        el(k).replaceChildren(new Option("All", ""));
        for (const v of [...new Set(a.map((r) => r[k]).filter(Boolean))].sort())
          el(k).add(new Option(v, v));
      }
      for (const k of ["country", "device", "page", "from", "to"]) {
        el(k).value = "";
        el(k).disabled =
          !a.length || !((["from", "to"].includes(k) ? "date" : k) in a[0]);
      }
      show();
    } catch (e) {
      if (token === version) root.textContent = e.message;
    }
  }
  el("clear").onclick = () => {
    el("current").value = el("previous").value = "";
    load();
  };
  el("current").onchange = el("previous").onchange = load;
  el("filters").oninput = show;
}
