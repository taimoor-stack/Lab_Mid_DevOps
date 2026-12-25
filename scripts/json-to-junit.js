const fs = require("fs");
const path = require("path");

const inputPath = path.join(process.cwd(), "test-results.json");
const outputPath = path.join(process.cwd(), "junit.xml");

function escapeXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

if (!fs.existsSync(inputPath)) {
  const fallback =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<testsuites name="jest" tests="1" failures="1">\n' +
    '  <testsuite name="test-results" tests="1" failures="1" time="0">\n' +
    '    <testcase classname="jest" name="Missing test-results.json" time="0">\n' +
    '      <failure message="test-results.json was not generated">Jest failed before producing JSON output.</failure>\n' +
    "    </testcase>\n" +
    "  </testsuite>\n" +
    "</testsuites>\n";
  fs.writeFileSync(outputPath, fallback, "utf8");
  process.exit(0);
}

const data = JSON.parse(fs.readFileSync(inputPath, "utf8"));
const suites = data.testResults || [];
const totalTests = data.numTotalTests || 0;
const totalFailures = data.numFailedTests || 0;

let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
xml += `<testsuites name="jest" tests="${totalTests}" failures="${totalFailures}">\n`;

for (const suite of suites) {
  const tests = suite.assertionResults || [];
  const suiteFailures = tests.filter((t) => t.status === "failed").length;
  const suiteTime =
    suite.startTime != null && suite.endTime != null
      ? ((suite.endTime - suite.startTime) / 1000).toFixed(3)
      : "0";
  xml += `  <testsuite name="${escapeXml(suite.name)}" tests="${tests.length}" failures="${suiteFailures}" time="${suiteTime}">\n`;

  for (const t of tests) {
    const className = (t.ancestorTitles || []).join(" ") || suite.name;
    const testTime = ((t.duration || 0) / 1000).toFixed(3);
    xml += `    <testcase classname="${escapeXml(className)}" name="${escapeXml(t.title)}" time="${testTime}">`;
    if (t.status === "failed") {
      const msg = (t.failureMessages || ["Test failed"]).join("\n");
      const firstLine = msg.split("\n")[0];
      xml += `\n      <failure message="${escapeXml(firstLine)}">${escapeXml(msg)}</failure>\n    `;
    } else if (t.status === "pending" || t.status === "skipped") {
      xml += `\n      <skipped/>\n    `;
    }
    xml += `</testcase>\n`;
  }

  xml += `  </testsuite>\n`;
}

xml += `</testsuites>\n`;
fs.writeFileSync(outputPath, xml, "utf8");
console.log(`JUnit report written to ${outputPath}`);