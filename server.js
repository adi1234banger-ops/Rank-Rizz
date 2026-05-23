import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { access, appendFile, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const PORT = Number(process.env.PORT || process.env.API_PORT || 3001);
const DIST_DIR = path.join(process.cwd(), "dist");
const STORAGE_DIR = path.join(process.cwd(), process.env.STORAGE_DIR || "storage");
const JSONL_FILE = path.join(STORAGE_DIR, "paid-report-requests.jsonl");
const CSV_FILE = path.join(STORAGE_DIR, "paid-report-requests.csv");
const CSV_HEADER =
  "id,createdAt,name,phone,email,planId,planName,price,examId,examName,hopium,inputs,result,prediction\n";

function sendJson(response, status, payload) {
  response.writeHead(status, {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json",
  });
  response.end(JSON.stringify(payload));
}

function contentType(filePath) {
  const extension = path.extname(filePath).toLowerCase();
  const types = {
    ".css": "text/css; charset=utf-8",
    ".html": "text/html; charset=utf-8",
    ".ico": "image/x-icon",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".txt": "text/plain; charset=utf-8",
    ".webp": "image/webp",
  };

  return types[extension] || "application/octet-stream";
}

async function sendFile(response, filePath) {
  const file = await readFile(filePath);
  response.writeHead(200, { "Content-Type": contentType(filePath) });
  response.end(file);
}

async function serveStatic(request, response) {
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  const requestedPath = url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname);
  const safePath = path.normalize(requestedPath).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(DIST_DIR, safePath);

  if (!filePath.startsWith(DIST_DIR)) {
    sendJson(response, 403, { ok: false, message: "Forbidden." });
    return;
  }

  try {
    const fileStat = await stat(filePath);
    if (fileStat.isFile()) {
      await sendFile(response, filePath);
      return;
    }
  } catch {
    // Fall through to the SPA shell.
  }

  try {
    await sendFile(response, path.join(DIST_DIR, "index.html"));
  } catch {
    sendJson(response, 404, {
      ok: false,
      message: "Build files not found. Run npm.cmd run build first.",
    });
  }
}

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";

    request.on("data", (chunk) => {
      body += chunk;

      if (body.length > 1_000_000) {
        reject(new Error("Request is too large."));
        request.destroy();
      }
    });

    request.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("Invalid JSON."));
      }
    });

    request.on("error", reject);
  });
}

function asText(value) {
  return String(value || "").trim();
}

function csvCell(value) {
  const text = typeof value === "string" ? value : JSON.stringify(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

function normalizeRequest(body) {
  const buyer = {
    name: asText(body?.buyer?.name),
    phone: asText(body?.buyer?.phone),
    email: asText(body?.buyer?.email),
  };

  if (!buyer.name || !buyer.phone) {
    const error = new Error("Name and WhatsApp number are required.");
    error.status = 400;
    throw error;
  }

  return {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    buyer,
    plan: {
      id: asText(body?.plan?.id),
      name: asText(body?.plan?.name),
      price: Number(body?.plan?.price || 0),
    },
    exam: {
      id: asText(body?.exam?.id),
      name: asText(body?.exam?.name),
    },
    hopium: Number(body?.hopium || 0),
    inputs: body?.inputs || {},
    result: body?.result || {},
    prediction: body?.prediction || {},
  };
}

async function ensureCsvHeader() {
  try {
    await access(CSV_FILE);
  } catch {
    await writeFile(CSV_FILE, CSV_HEADER, "utf8");
  }
}

async function saveRequest(record) {
  await mkdir(STORAGE_DIR, { recursive: true });
  await ensureCsvHeader();

  const csvRow = [
    record.id,
    record.createdAt,
    record.buyer.name,
    record.buyer.phone,
    record.buyer.email,
    record.plan.id,
    record.plan.name,
    record.plan.price,
    record.exam.id,
    record.exam.name,
    record.hopium,
    record.inputs,
    record.result,
    record.prediction,
  ]
    .map(csvCell)
    .join(",");

  await Promise.all([
    appendFile(JSONL_FILE, `${JSON.stringify(record)}\n`, "utf8"),
    appendFile(CSV_FILE, `${csvRow}\n`, "utf8"),
  ]);
}

const server = createServer(async (request, response) => {
  if (request.method === "OPTIONS") {
    sendJson(response, 204, {});
    return;
  }

  if (request.method === "GET" && request.url === "/api/health") {
    sendJson(response, 200, { ok: true });
    return;
  }

  if (request.method === "POST" && request.url === "/api/report-requests") {
    try {
      const body = await readJsonBody(request);
      const record = normalizeRequest(body);
      await saveRequest(record);
      sendJson(response, 201, {
        ok: true,
        id: record.id,
        file: path.relative(process.cwd(), JSONL_FILE),
        csvFile: path.relative(process.cwd(), CSV_FILE),
      });
    } catch (error) {
      sendJson(response, error.status || 500, {
        ok: false,
        message: error.message || "Unable to save request.",
      });
    }
    return;
  }

  if (request.url?.startsWith("/api/")) {
    sendJson(response, 404, { ok: false, message: "Not found." });
    return;
  }

  await serveStatic(request, response);
});

server.listen(PORT, () => {
  console.log(`Server running on http://127.0.0.1:${PORT}`);
  console.log(`JSONL file: ${JSONL_FILE}`);
  console.log(`CSV file:   ${CSV_FILE}`);
});
