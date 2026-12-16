#!/usr/bin/env node
/**
 * Minimal dependency-free Cloudflare R2 (S3 API) helper for TAVYRA backups.
 *
 * Required env:
 *   R2_ENDPOINT          https://<account_id>.r2.cloudflarestorage.com
 *   R2_BUCKET            bucket name (default: tavyra-backups)
 *   R2_ACCESS_KEY_ID
 *   R2_SECRET_ACCESS_KEY
 * Optional: R2_REGION (default: auto)
 *
 * Commands:
 *   upload <file> [remoteKey]
 *   list [prefix]
 *   prune [--prefix production/postgres/] [--days 30]
 *   check
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const SERVICE = "s3";

function env(name, fallback = "") {
  const value = process.env[name];
  if (value === undefined || value === "") {
    if (fallback !== "") return fallback;
    throw new Error(`Missing required environment variable ${name}`);
  }
  return value;
}

function endpoint() {
  let value = env("R2_ENDPOINT");
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;
  return value.replace(/\/+$/, "");
}

function bucketName() {
  return env("R2_BUCKET", "tavyra-backups");
}

function region() {
  return env("R2_REGION", "auto");
}

function encodeRfc3986(value) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
}

function encodePath(value) {
  return value
    .split("/")
    .map((segment) => encodeRfc3986(segment))
    .join("/");
}

function sha256Hex(data) {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function hmac(key, data) {
  return crypto.createHmac("sha256", key).update(data).digest();
}

function signingKey(secret, dateStamp, regionName, serviceName) {
  const kDate = hmac(`AWS4${secret}`, dateStamp);
  const kRegion = hmac(kDate, regionName);
  const kService = hmac(kRegion, serviceName);
  return hmac(kService, "aws4_request");
}

function canonicalQueryString(query) {
  const entries = Object.entries(query ?? {})
    .filter(([, value]) => value !== undefined && value !== null)
    .map(([key, value]) => [encodeRfc3986(key), encodeRfc3986(String(value))])
    .sort(([aKey, aValue], [bKey, bValue]) => (aKey === bKey ? aValue.localeCompare(bValue) : aKey.localeCompare(bKey)));
  return {
    canonical: entries.map(([key, value]) => `${key}=${value}`).join("&"),
    queryString: entries.map(([key, value]) => `${key}=${value}`).join("&"),
  };
}

async function s3Request(method, pathName, { body = Buffer.alloc(0), query = {}, headers = {} } = {}) {
  const endpointUrl = new URL(endpoint());
  const bucket = bucketName();
  const encodedPath = pathName === "" ? `/${encodeRfc3986(bucket)}` : `/${encodeRfc3986(bucket)}/${encodePath(pathName.replace(/^\/+/, ""))}`;
  const { canonical: canonicalQuery, queryString } = canonicalQueryString(query);

  const now = new Date();
  const amzDate = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(body);

  const allHeaders = {
    host: endpointUrl.host,
    "x-amz-content-sha256": payloadHash,
    "x-amz-date": amzDate,
    ...headers,
  };
  const normalizedHeaders = Object.fromEntries(
    Object.entries(allHeaders).map(([key, value]) => [key.toLowerCase(), String(value).trim().replace(/\s+/g, " ")]),
  );
  const signedHeaderNames = Object.keys(normalizedHeaders).sort();
  const canonicalHeaders = signedHeaderNames.map((name) => `${name}:${normalizedHeaders[name]}\n`).join("");
  const signedHeaders = signedHeaderNames.join(";");

  const canonicalRequest = [
    method.toUpperCase(),
    encodedPath,
    canonicalQuery,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join("\n");

  const scope = `${dateStamp}/${region()}/${SERVICE}/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    scope,
    sha256Hex(canonicalRequest),
  ].join("\n");
  const signature = hmac(
    signingKey(env("R2_SECRET_ACCESS_KEY"), dateStamp, region(), SERVICE),
    stringToSign,
  ).toString("hex");

  const authorization = `AWS4-HMAC-SHA256 Credential=${env("R2_ACCESS_KEY_ID")}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const requestHeaders = {};
  for (const name of signedHeaderNames) {
    if (name === "host") continue;
    requestHeaders[name] = normalizedHeaders[name];
  }
  requestHeaders.authorization = authorization;

  const url = `${endpoint()}${encodedPath}${queryString ? `?${queryString}` : ""}`;
  return fetch(url, {
    method: method.toUpperCase(),
    headers: requestHeaders,
    body: method.toUpperCase() === "GET" || method.toUpperCase() === "HEAD" || method.toUpperCase() === "DELETE" ? undefined : body,
    signal: AbortSignal.timeout(60_000),
  });
}

async function uploadFile(filePath, remoteKey) {
  if (!fs.existsSync(filePath)) throw new Error(`File not found: ${filePath}`);
  const body = fs.readFileSync(filePath);
  const res = await s3Request("PUT", remoteKey, {
    body,
    headers: { "content-type": "application/octet-stream" },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`R2 upload failed (${res.status}): ${text.slice(0, 400)}`);
  }
  const etag = res.headers.get("etag") ?? "";
  return { key: remoteKey, bytes: body.length, etag };
}

function parseXmlBlock(xml, tag) {
  const match = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "i"));
  return match ? match[1].trim() : "";
}

async function listObjects(prefix = "") {
  const objects = [];
  let continuationToken;
  do {
    const query = {
      "list-type": "2",
      prefix,
      ...(continuationToken ? { "continuation-token": continuationToken } : {}),
    };
    const res = await s3Request("GET", "", { query });
    if (!res.ok) {
      const text = await res.text();
      throw new Error(`R2 list failed (${res.status}): ${text.slice(0, 400)}`);
    }
    const xml = await res.text();
    const contents = xml.match(/<Contents>[\s\S]*?<\/Contents>/gi) ?? [];
    for (const block of contents) {
      objects.push({
        key: parseXmlBlock(block, "Key"),
        lastModified: parseXmlBlock(block, "LastModified"),
        size: Number(parseXmlBlock(block, "Size") || "0"),
      });
    }
    continuationToken = parseXmlBlock(xml, "NextContinuationToken") || undefined;
  } while (continuationToken);
  return objects;
}

async function deleteObject(key) {
  const res = await s3Request("DELETE", key);
  if (!res.ok && res.status !== 404) {
    const text = await res.text();
    throw new Error(`R2 delete failed (${res.status}): ${text.slice(0, 400)}`);
  }
}

async function prune(prefix, days) {
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const objects = await listObjects(prefix);
  const removed = [];
  for (const object of objects) {
    const timestamp = Date.parse(object.lastModified);
    if (Number.isFinite(timestamp) && timestamp < cutoff) {
      await deleteObject(object.key);
      removed.push(object.key);
    }
  }
  return { scanned: objects.length, removed };
}

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const flags = {};
  const positional = [];
  for (const arg of rest) {
    if (arg.startsWith("--")) {
      const [key, value] = arg.slice(2).split("=");
      if (value !== undefined) flags[key] = value;
      else if (rest[rest.indexOf(arg) + 1] && !rest[rest.indexOf(arg) + 1].startsWith("--")) {
        flags[key] = rest[rest.indexOf(arg) + 1];
      } else flags[key] = true;
    } else positional.push(arg);
  }
  return { command, positional, flags };
}

async function main() {
  const { command, positional, flags } = parseArgs(process.argv.slice(2));
  if (!command || command === "--help" || command === "help") {
    console.log("Usage: node scripts/r2-backup.mjs <upload|list|prune|check> ...");
    console.log("  upload <file> [remoteKey]");
    console.log("  list [prefix]");
    console.log("  prune --prefix production/postgres/ --days 30");
    console.log("  check");
    return;
  }

  if (command === "upload") {
    const file = positional.find((arg) => !Object.values(flags).includes(arg));
    if (!file) throw new Error("upload requires a file path");
    const remoteKey = flags.key || positional[1] || `production/postgres/${path.basename(file)}`;
    const result = await uploadFile(file, remoteKey);
    console.log(`R2 upload OK ${result.key} (${result.bytes} bytes, etag ${result.etag})`);
    return;
  }
  if (command === "list") {
    const prefix = flags.prefix !== undefined ? String(flags.prefix) : (positional[0] ?? "");
    const objects = await listObjects(prefix);
    for (const object of objects) console.log(`${object.lastModified}\t${object.size}\t${object.key}`);
    console.log(`\n${objects.length} object(s)`);
    return;
  }
  if (command === "prune") {
    const prefix = flags.prefix !== undefined ? String(flags.prefix) : "production/postgres/";
    const days = Number(flags.days ?? 30);
    if (!Number.isFinite(days) || days <= 0) throw new Error("--days must be a positive number");
    const result = await prune(prefix, days);
    console.log(`R2 prune scanned=${result.scanned} removed=${result.removed.length}`);
    for (const key of result.removed) console.log(`removed ${key}`);
    return;
  }
  if (command === "check") {
    const res = await s3Request("GET", "", { query: { "list-type": "2", "max-keys": "1" } });
    if (!res.ok) throw new Error(`R2 check failed (${res.status})`);
    console.log(`R2 check OK bucket=${bucketName()} endpoint=${new URL(endpoint()).host}`);
    return;
  }
  throw new Error(`Unknown command: ${command}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
