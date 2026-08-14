import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Transformers.js and its ONNX/sharp backends are only ever imported in the
  // browser (via a dynamic import in a client component). Keep them out of the
  // server bundle so the build doesn't try to resolve the Node-only backends.
  serverExternalPackages: ["@huggingface/transformers", "onnxruntime-node", "sharp", "@mlc-ai/web-llm"],
};

export default nextConfig;
