var COMFYUI_ERROR_CODES = require('./comfyui-error-codes').COMFYUI_ERROR_CODES;

function sleep(ms) {
  return new Promise(function (resolve) {
    setTimeout(resolve, ms);
  });
}

function toMessage(result, fallback) {
  if (!fallback) fallback = "Request failed";
  if (!result || typeof result !== "object") return fallback;
  return String(result.msg || result.message || result.error || fallback);
}

function makeCancelledError(message) {
  if (!message) message = "Run cancelled by user";
  var err = new Error(message);
  err.code = COMFYUI_ERROR_CODES.RUN_CANCELLED;
  return err;
}

function throwIfCancelled(options) {
  if (!options) return;
  if (typeof options.shouldCancel === "function" && options.shouldCancel()) {
    throw makeCancelledError();
  }
  if (options.signal && options.signal.aborted) {
    throw makeCancelledError("Operation aborted");
  }
}

async function parseJsonResponse(response) {
  if (!response) return null;
  var contentType = (response.headers.get("content-type") || "").toLowerCase();
  if (contentType.indexOf("application/json") !== -1) {
    try {
      return await response.json();
    } catch (_) {
      return null;
    }
  }
  // Try to parse as JSON regardless, some servers don't set content-type
  try {
    var text = await response.text();
    if (!text) return null;
    return JSON.parse(text);
  } catch (_) {
    return null;
  }
}

module.exports = {
  sleep: sleep,
  toMessage: toMessage,
  makeCancelledError: makeCancelledError,
  throwIfCancelled: throwIfCancelled,
  parseJsonResponse: parseJsonResponse
};
