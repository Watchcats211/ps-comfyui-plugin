async function parseWorkflowUsecase(options = {}) {
  const comfyui = options.comfyui;
  const workflowSource = String(options.workflowSource || "").trim();
  const apiKey = String(options.apiKey || "").trim();
  const preferredName = String(options.preferredName || "").trim();
  const log = options.log;

  if (!comfyui || typeof comfyui.loadWorkflow !== "function") {
    throw new Error("parseWorkflowUsecase requires comfyui.loadWorkflow");
  }
  if (!workflowSource) throw new Error("请先输入工作流 JSON 或来源");
  if (!apiKey) throw new Error("请先保存 API Key");

  let data;
  try {
    data = await comfyui.loadWorkflow(workflowSource, { apiKey, log });
  } catch (error) {
    const wrapped = error instanceof Error ? error : new Error(error && error.message ? error.message : String(error || "unknown error"));
    if (error && error.code) wrapped.code = String(error.code);
    if (error && typeof error.retryable === "boolean") wrapped.retryable = error.retryable;
    if (error && error.appId) wrapped.appId = String(error.appId);
    if (error && error.endpoint) wrapped.endpoint = String(error.endpoint);
    if (Array.isArray(error && error.reasons)) {
      wrapped.reasons = error.reasons
        .filter((item) => item !== undefined && item !== null && item !== "")
        .map((item) => String(item));
    }
    throw wrapped;
  }

  if (!data || !Array.isArray(data.inputs) || data.inputs.length === 0) {
    throw new Error("未识别到可用输入参数，请检查工作流 JSON 格式。");
  }

  return {
    appId: workflowSource,
    name: preferredName || String(data.name || "未命名工作流"),
    description: String(data.description || ""),
    inputs: Array.isArray(data.inputs) ? data.inputs : []
  };
}

module.exports = {
  parseWorkflowUsecase
};
