var COMFYUI_ERROR_CODES = require('./comfyui-error-codes').COMFYUI_ERROR_CODES;
var common = require('./comfyui-common');
var parser = require('./comfyui-parser');
var polling = require('./comfyui-polling');
var runner = require('./comfyui-runner');

var DEFAULT_SERVER_URL = "http://127.0.0.1:8188";
var store_inst = null;

// Allow store injection for server URL lookups
function setStore(s) {
  store_inst = s;
}

function resolveServerUrl(serverUrl) {
  if (serverUrl) return serverUrl;
  // Try to get serverUrl from store
  var url = null;
  if (store_inst && typeof store_inst.getServerUrl === "function") {
    try { url = store_inst.getServerUrl(); } catch (e) {}
  }
  return url || DEFAULT_SERVER_URL;
}

// ----------------------------------------------------------------
// Helper: resolve fetch implementation
// ----------------------------------------------------------------
function resolveFetch() {
  return typeof fetch !== "undefined" ? fetch : null;
}

// ----------------------------------------------------------------
// 1. loadWorkflow — Load a workflow JSON and parse its inputs
// ----------------------------------------------------------------
function loadWorkflow(workflowSource, options) {
  var workflowJson;

  if (typeof workflowSource === "string") {
    try {
      workflowJson = JSON.parse(workflowSource);
    } catch (e) {
      var err = new Error("Failed to parse workflow JSON string: " + e.message);
      err.code = COMFYUI_ERROR_CODES.WORKFLOW_LOAD_FAILED;
      throw err;
    }
  } else if (workflowSource && typeof workflowSource === "object") {
    workflowJson = workflowSource;
  } else {
    var err = new Error("Invalid workflow source: expected JSON string or object");
    err.code = COMFYUI_ERROR_CODES.WORKFLOW_LOAD_FAILED;
    throw err;
  }

  return parser.parseWorkflowInputs(workflowJson, options || {});
}

// ----------------------------------------------------------------
// 2. runWorkflow (params object) — Main end-to-end runner
// ----------------------------------------------------------------
async function runWorkflow(params) {
  var serverUrl = resolveServerUrl(params.serverUrl);
  var workflowJson = params.workflowJson;
  var inputValues = params.inputValues || {};
  var nodeMap = params.nodeMap || {};
  var imageData = params.imageData;
  var fileName = params.fileName || ("pixelrunner_" + Date.now() + ".png");
  var options = params.options || {};

  var log = typeof options.log === "function" ? options.log : function () {};

  var helpers = {
    fetchImpl: resolveFetch(),
    sleep: common.sleep,
    throwIfCancelled: common.throwIfCancelled,
    parseJsonResponse: common.parseJsonResponse,
    toMessage: common.toMessage
  };

  // Step 1: Upload image if provided
  var uploadedImage = null;
  if (imageData) {
    log("Uploading image to ComfyUI...", "info");
    uploadedImage = await runner.uploadImage({
      serverUrl: serverUrl,
      imageData: imageData,
      fileName: fileName,
      options: options,
      helpers: helpers
    });
    log("Image uploaded: " + uploadedImage.name, "info");
  }

  // Step 2: Submit workflow
  log("Submitting workflow to ComfyUI...", "info");
  var promptId = await runner.submitWorkflowCore({
    serverUrl: serverUrl,
    workflowJson: workflowJson,
    inputValues: inputValues,
    nodeMap: nodeMap,
    uploadedImage: uploadedImage,
    options: options,
    helpers: helpers
  });

  // Step 3: Poll for completion
  log("Waiting for prompt " + promptId + " to complete...", "info");
  var historyEntry = await polling.pollWorkflowOutputCore({
    serverUrl: serverUrl,
    promptId: promptId,
    options: {
      pollIntervalMs: options.pollIntervalMs || 2000,
      timeoutMs: options.timeoutMs || 180000,
      log: log,
      signal: options.signal,
      shouldCancel: options.shouldCancel
    },
    helpers: helpers
  });

  // Step 4: Extract output images
  var outputImages = polling.extractOutputImages(historyEntry);
  log("Workflow complete, output images: " + outputImages.length, "info");

  return {
    promptId: promptId,
    outputImages: outputImages,
    historyEntry: historyEntry
  };
}

// ----------------------------------------------------------------
// WRAPPER METHODS — Match signatures expected by job-scheduler
// ----------------------------------------------------------------

/**
 * Wrapper: runAppTask(apiKey, appItem, inputValues, options)
 * Matches old RunningHub signature for job-scheduler compatibility.
 * apiKey is ignored; uses serverUrl from store instead.
 * appItem contains workflowJson, nodeMap, and inputs definition.
 * inputValues has the captured image arrayBuffer + text values.
 */
async function runAppTask(apiKey, appItem, inputValues, options) {
  if (options === undefined) options = {};
  var log = typeof options.log === "function" ? options.log : function () {};

  // Get server URL
  var serverUrl = resolveServerUrl({ serverUrl: null });

  // Extract workflow JSON and nodeMap from the stored app item
  var workflowJson = appItem.workflowJson;
  if (!workflowJson) {
    throw new Error("No workflow JSON found in saved workflow item");
  }
  var nodeMap = appItem.nodeMap || {};

  // Extract captured image data from inputValues (first image input)
  var imageData = null;
  var imageInputKey = null;
  var inputs = appItem.inputs || [];
  for (var i = 0; i < inputs.length; i++) {
    if (inputs[i].type === "image" && inputValues[inputs[i].key]) {
      var val = inputValues[inputs[i].key];
      if (val && val.arrayBuffer) {
        imageData = val.arrayBuffer;
      } else if (val instanceof ArrayBuffer) {
        imageData = val;
      } else if (val && val.arrayBuffer instanceof ArrayBuffer) {
        imageData = val.arrayBuffer;
      }
      imageInputKey = inputs[i].key;
      break;
    }
  }

  // Build text input values (keyed by the node key format)
  var textValues = {};
  for (var key in inputValues) {
    if (inputValues.hasOwnProperty(key) && key !== imageInputKey) {
      var val = inputValues[key];
      if (val && val.arrayBuffer) continue; // skip additional image buffers
      textValues[key] = val;
    }
  }

  log("Running workflow with " + Object.keys(textValues).length + " text inputs and " + (imageData ? "1 image" : "0 images"), "info");

  var result = await runWorkflow({
    serverUrl: serverUrl,
    workflowJson: workflowJson,
    inputValues: textValues,
    nodeMap: nodeMap,
    imageData: imageData,
    fileName: "ps_capture_" + Date.now() + ".png",
    options: {
      log: log,
      signal: options.signal,
      pollIntervalMs: options.pollIntervalMs,
      timeoutMs: options.timeoutMs,
      shouldCancel: options.shouldCancel
    }
  });

  // Return the prompt ID as task ID
  return result.promptId;
}

/**
 * Wrapper: pollForCompletion(apiKey, taskId, settings, options)
 * Matches old RunningHub signature.
 */
async function pollForCompletion(apiKey, taskId, settings, options) {
  if (options === undefined) options = {};
  var log = typeof options.log === "function" ? options.log : function () {};

  var serverUrl = resolveServerUrl({ serverUrl: null });
  var pollIntervalMs = (settings && settings.pollInterval ? Math.max(1, Number(settings.pollInterval)) : 2) * 1000;
  var timeoutMs = (settings && settings.timeout ? Math.max(10, Number(settings.timeout)) : 180) * 1000;

  var historyEntry = await polling.pollWorkflowOutputCore({
    serverUrl: serverUrl,
    promptId: taskId,
    options: {
      pollIntervalMs: pollIntervalMs,
      timeoutMs: timeoutMs,
      log: log,
      signal: options.signal
    },
    helpers: {
      fetchImpl: resolveFetch(),
      sleep: common.sleep,
      throwIfCancelled: common.throwIfCancelled,
      parseJsonResponse: common.parseJsonResponse,
      toMessage: common.toMessage
    }
  });

  var outputImages = polling.extractOutputImages(historyEntry);
  if (!outputImages || outputImages.length === 0) {
    throw new Error("No output images found in workflow result");
  }

  // Build a download URL for the first output image
  var firstImg = outputImages[0];
  var baseUrl = serverUrl.replace(/\/+$/, "");
  var downloadUrl = baseUrl + "/view?filename=" + encodeURIComponent(firstImg.filename) +
    "&subfolder=" + encodeURIComponent(firstImg.subfolder || "") +
    "&type=" + encodeURIComponent(firstImg.type || "output") +
    "&format=png";

  return downloadUrl;
}

/**
 * Wrapper: downloadResult(url, options)
 * Matches old RunningHub signature.
 */
async function downloadResult(url, options) {
  if (options === undefined) options = {};
  var safeFetch = resolveFetch();
  if (!safeFetch) throw new Error("No fetch implementation available");

  var response = await safeFetch(url, {
    method: "GET",
    signal: options.signal
  });

  if (!response.ok) {
    var err = new Error("Failed to download result (HTTP " + response.status + ")");
    err.code = COMFYUI_ERROR_CODES.IMAGE_DOWNLOAD_FAILED;
    throw err;
  }

  return response.arrayBuffer();
}

// ----------------------------------------------------------------
// 3. pollWorkflowOutput — Poll for workflow completion (params)
// ----------------------------------------------------------------
async function pollWorkflowOutputFn(params) {
  var serverUrl = resolveServerUrl(params.serverUrl);
  var promptId = params.promptId;
  var options = params.options || {};

  var helpers = {
    fetchImpl: resolveFetch(),
    sleep: common.sleep,
    throwIfCancelled: common.throwIfCancelled,
    parseJsonResponse: common.parseJsonResponse,
    toMessage: common.toMessage
  };

  var historyEntry = await polling.pollWorkflowOutputCore({
    serverUrl: serverUrl,
    promptId: promptId,
    options: options,
    helpers: helpers
  });

  var outputImages = polling.extractOutputImages(historyEntry);

  return {
    outputImages: outputImages,
    historyEntry: historyEntry
  };
}

// ----------------------------------------------------------------
// 4. cancelWorkflow — Cancel/interrupt a running prompt
// ----------------------------------------------------------------
async function cancelWorkflow(params) {
  var serverUrl = resolveServerUrl(params && params.serverUrl);
  var options = params && params.options ? params.options : {};
  var log = typeof options.log === "function" ? options.log : function () {};

  var safeFetch = resolveFetch();
  if (!safeFetch) throw new Error("No fetch implementation available");

  var baseUrl = serverUrl.replace(/\/+$/, "");

  try {
    log("Interrupting ComfyUI prompt via /interrupt...", "info");
    var response = await safeFetch(baseUrl + "/interrupt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: options.signal
    });

    if (response.ok) {
      log("Interrupt signal sent successfully", "info");
      return true;
    }
    log("Interrupt returned HTTP " + response.status, "warn");
  } catch (error) {
    log("Interrupt request failed: " + error.message, "warn");
  }

  return false;
}

// ----------------------------------------------------------------
// 5. downloadResultImage — Download an output image from ComfyUI
// ----------------------------------------------------------------
async function downloadResultImage(params) {
  var serverUrl = resolveServerUrl(params.serverUrl);
  var filename = params.filename;
  var subfolder = params.subfolder || "";
  var type = params.type || "output";
  var format = params.format || "png";
  var options = params.options || {};

  var safeFetch = resolveFetch();
  if (!safeFetch) throw new Error("No fetch implementation available");

  if (!filename) {
    var err = new Error("No filename specified for download");
    err.code = COMFYUI_ERROR_CODES.IMAGE_DOWNLOAD_FAILED;
    throw err;
  }

  var viewUrl = serverUrl.replace(/\/+$/, "") +
    "/view?" +
    "filename=" + encodeURIComponent(filename) +
    "&subfolder=" + encodeURIComponent(subfolder) +
    "&type=" + encodeURIComponent(type) +
    "&format=" + encodeURIComponent(format);

  var response = await safeFetch(viewUrl, {
    method: "GET",
    signal: options.signal
  });

  if (!response.ok) {
    var err = new Error("Failed to download image " + filename + " (HTTP " + response.status + ")");
    err.code = COMFYUI_ERROR_CODES.IMAGE_DOWNLOAD_FAILED;
    throw err;
  }

  return response.arrayBuffer();
}

// ----------------------------------------------------------------
// 6. fetchServerStatus — Check ComfyUI server health
// ----------------------------------------------------------------
async function fetchServerStatus(params) {
  var serverUrl = resolveServerUrl(params && params.serverUrl);
  var options = params && params.options ? params.options : {};

  var safeFetch = resolveFetch();
  if (!safeFetch) throw new Error("No fetch implementation available");

  var statusUrl = serverUrl.replace(/\/+$/, "") + "/system_stats";

  var response = await safeFetch(statusUrl, {
    method: "GET",
    signal: options.signal
  });

  if (!response.ok) {
    var err = new Error("Server status check failed (HTTP " + response.status + ")");
    err.code = COMFYUI_ERROR_CODES.SERVER_UNREACHABLE;
    throw err;
  }

  var stats = await common.parseJsonResponse(response);
  return stats || {};
}

// ----------------------------------------------------------------
// Exports
// ----------------------------------------------------------------
module.exports = {
  setStore: setStore,
  loadWorkflow: loadWorkflow,
  runWorkflow: runWorkflow,
  // Wrappers for job-scheduler compatibility
  runAppTask: runAppTask,
  pollForCompletion: pollForCompletion,
  downloadResult: downloadResult,
  // Original API
  pollWorkflowOutput: pollWorkflowOutputFn,
  cancelWorkflow: cancelWorkflow,
  downloadResultImage: downloadResultImage,
  fetchServerStatus: fetchServerStatus
};
