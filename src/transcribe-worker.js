import { pipeline, env } from "@huggingface/transformers";

env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = new URL("./models/", self.location.href).href;
env.backends.onnx.wasm.wasmPaths = new URL("./wasm/", self.location.href).href;
env.backends.onnx.wasm.numThreads = 1;
let transcriber;

self.onmessage = async (event) => {
  if (event.data.type !== "transcribe") return;
  try {
    self.postMessage({ type: "status", progress: 12, status: "首次使用正在下载精确英语模型…" });
    transcriber ||= await pipeline("automatic-speech-recognition", "Xenova/whisper-base.en", {
      dtype: "q8",
      progress_callback: (item) => {
        if (item.status === "progress") {
          self.postMessage({ type: "status", progress: 12 + (item.progress || 0) * 0.48, status: `正在准备识别模型 ${Math.round(item.progress || 0)}%` });
        }
      },
    });
    self.postMessage({ type: "status", progress: 64, status: "正在逐句识别英语…", title: "正在识别每一句…", desc: "视频越长，需要的时间越多。" });
    const result = await transcriber(event.data.audio, { return_timestamps: "word", chunk_length_s: 30, stride_length_s: 5 });
    self.postMessage({ type: "result", result });
  } catch (error) {
    self.postMessage({ type: "error", message: error?.message || String(error) });
  }
};
