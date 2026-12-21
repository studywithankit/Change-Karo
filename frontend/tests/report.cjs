const {
  parseCSV,
  group,
  band,
  overlaps,
  changes,
} = require("../../reports-local/report.js");
const assert = require("node:assert/strict");
const rows = parseCSV(
  '\uFEFFTop queries,Page,Clicks,Impressions,Position\r\n"a,b",/one,1,"1,000",10\r\n"a,b",/two,5,500,19',
);
assert.equal(group(rows, "query")[0].pos, 13);
assert.equal(group(rows)[0].ctr, 0.4);
assert.equal(overlaps(rows).length, 1);
assert.deepEqual(changes(rows, [{ page: "/one", impressions: 1100 }]), [
  ["/one", -100],
]);
assert.deepEqual(
  [1, 2.5, 8, 11, 45, 66, 101, null].map(band),
  [0, 1, 2, 3, 4, 5, 6, 7],
);
assert.throws(() => parseCSV("Clicks,Impressions\n1,x"));
assert.equal(parseCSV("Source;Sessions\nclaude.ai;2")[0].sessions, 2);
console.log("Reporting tests passed");
