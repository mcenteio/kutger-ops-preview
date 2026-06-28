import { createReadStream, existsSync, statSync } from "node:fs";
import { timingSafeEqual } from "node:crypto";
import { createServer } from "node:http";
import { join, normalize, resolve } from "node:path";

const port = Number(process.env.PORT || 8080);
const username = process.env.KUTGER_OPS_USERNAME || "team";
const password = process.env.KUTGER_OPS_PASSWORD;
const distDir = resolve("dist");

const mimeTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".js", "text/javascript; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".webp", "image/webp"],
]);

if (!password) {
  console.error("KUTGER_OPS_PASSWORD must be set before starting the secure server.");
  process.exit(1);
}

function safeEqual(left, right) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function isAuthorized(request) {
  const header = request.headers.authorization;
  if (!header?.startsWith("Basic ")) return false;

  const decoded = Buffer.from(header.slice(6), "base64").toString("utf8");
  const separatorIndex = decoded.indexOf(":");
  if (separatorIndex === -1) return false;

  return (
    safeEqual(decoded.slice(0, separatorIndex), username) &&
    safeEqual(decoded.slice(separatorIndex + 1), password)
  );
}

function sendAuth(response) {
  response.writeHead(401, {
    "Cache-Control": "no-store",
    "Content-Type": "text/plain; charset=utf-8",
    "WWW-Authenticate": 'Basic realm="65 Kutger Ops", charset="UTF-8"',
  });
  response.end("Authentication required.");
}

function resolveRequestPath(url) {
  const parsedUrl = new URL(url, `http://localhost:${port}`);
  const rawPath = parsedUrl.pathname === "/" ? "/index.html" : parsedUrl.pathname;
  const safePath = normalize(decodeURIComponent(rawPath)).replace(/^(\.\.[/\\])+/, "");
  const fullPath = resolve(join(distDir, safePath));

  if (!fullPath.startsWith(distDir)) return null;
  if (existsSync(fullPath) && statSync(fullPath).isFile()) return fullPath;

  return join(distDir, "index.html");
}

function extensionFor(filePath) {
  const lastDot = filePath.lastIndexOf(".");
  return lastDot === -1 ? "" : filePath.slice(lastDot);
}

const server = createServer((request, response) => {
  if (!isAuthorized(request)) {
    sendAuth(response);
    return;
  }

  const filePath = resolveRequestPath(request.url || "/");
  if (!filePath || !existsSync(filePath)) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Not found.");
    return;
  }

  const extension = extensionFor(filePath);
  const isAsset = filePath.includes(`${join("dist", "assets")}/`);

  response.writeHead(200, {
    "Cache-Control": isAsset ? "public, max-age=31536000, immutable" : "no-store",
    "Content-Type": mimeTypes.get(extension) || "application/octet-stream",
    "Referrer-Policy": "same-origin",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
  });

  createReadStream(filePath).pipe(response);
});

server.listen(port, () => {
  console.log(`65 Kutger Ops secure server listening on port ${port}`);
});
