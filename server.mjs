import http from "node:http";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve("public");
const port = Number(process.env.PORT || 3000);
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css" };
let transcriberPromise;

async function getTranscriber() {
  if (!transcriberPromise) {
    transcriberPromise = import("@huggingface/transformers").then(({ pipeline, env }) => {
      env.remoteHost = process.env.HF_ENDPOINT || "https://hf-mirror.com/";
      return pipeline("automatic-speech-recognition", "Xenova/whisper-base.en", { dtype: "q8" });
    });
  }
  return transcriberPromise;
}

http.createServer(async (req, res) => {
  if (req.url === "/api/health") {
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify({ ok: true })); return;
  }
  if (req.url === "/api/transcribe" && req.method === "POST") {
    try {
      const parts = []; let size = 0;
      for await (const part of req) {
        size += part.length;
        if (size > 100 * 1024 * 1024) throw new Error("音频过长，请使用较短的视频");
        parts.push(part);
      }
      const body = Buffer.concat(parts);
      const audio = new Float32Array(body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength));
      const transcriber = await getTranscriber();
      const result = await transcriber(audio, { return_timestamps: "word", chunk_length_s: 30, stride_length_s: 5 });
      res.writeHead(200, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify(result));
    } catch (error) {
      console.error(error);
      res.writeHead(500, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: error?.message || String(error) }));
    }
    return;
  }
  const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  const requested = pathname === "/" ? "/index.html" : pathname;
  const file = path.resolve(root, `.${requested}`);
  if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); res.end("Not found"); return;
  }
  res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
}).listen(port, "0.0.0.0", () => console.log(`Little Ear Reader listening on ${port}`));
