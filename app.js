const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function getDataDir() {
  return process.env.DATA_DIR || path.join(__dirname, "data");
}

function getDataFile() {
  return path.join(getDataDir(), "submissions.json");
}

function ensureDataDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function loadSubmissions() {
  const file = getDataFile();
  if (!fs.existsSync(file)) {
    return [];
  }
  const raw = fs.readFileSync(file, "utf8").trim();
  return raw ? JSON.parse(raw) : [];
}

function saveSubmissions(submissions) {
  const dir = getDataDir();
  ensureDataDir(dir);
  const file = path.join(dir, "submissions.json");
  const tmpFile = `${file}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(submissions, null, 2), "utf8");
  fs.renameSync(tmpFile, file);
}

function isValidUrl(string) {
  try {
    const url = new URL(string);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch (_) {
    return false;
  }
}

app.get("/health", (req, res) => {
  try {
    ensureDataDir(getDataDir());
    return res.status(200).json({ status: "ok" });
  } catch (err) {
    return res.status(500).json({ status: "error", message: err.message });
  }
});

app.post("/api/submissions", (req, res) => {
  const { name, regNo, title, url } = req.body || {};

  // Validation: Required fields check
  if (!name || !regNo || !title || !url) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  // Validation: URL format check
  if (!isValidUrl(url)) {
    return res.status(400).json({ error: "Invalid submission URL" });
  }

  const submissions = loadSubmissions();
  const nextId =
    submissions.length > 0
      ? Math.max(...submissions.map((s) => Number(s.id) || 0)) + 1
      : 1;

  const submission = {
    id: nextId,
    name,
    regNo,
    title,
    url,
    createdAt: new Date().toISOString(),
  };

  submissions.push(submission);
  saveSubmissions(submissions);

  return res
    .status(201)
    .json({ message: "Submission saved successfully", submission });
});

app.get("/api/submissions", (req, res) => {
  return res.status(200).json(loadSubmissions());
});

module.exports = app;

if (require.main === module) {
  const PORT = Number(process.env.PORT) || 3000;
  const HOST = "0.0.0.0";
  ensureDataDir(getDataDir());
  app.listen(PORT, HOST, () => {
    console.log(
      `Server running on http://${HOST}:${PORT} (DATA_DIR=${getDataDir()})`
    );
  });
}