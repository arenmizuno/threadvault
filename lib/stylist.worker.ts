// Web Worker host for the WebLLM stylist. Running the model here keeps the
// heavy token generation off the main thread so the UI stays responsive.
import { WebWorkerMLCEngineHandler } from '@mlc-ai/web-llm';

const handler = new WebWorkerMLCEngineHandler();
self.onmessage = (msg: MessageEvent) => {
  handler.onmessage(msg);
};
