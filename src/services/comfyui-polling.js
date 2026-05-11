var COMFYUI_ERROR_CODES = require('./comfyui-error-codes').COMFYUI_ERROR_CODES;

/**
 * Poll the ComfyUI /history endpoint until a prompt completes.
 *
 * @param {object} params
 * @param {string} params.serverUrl - ComfyUI server URL (e.g. "http://127.0.0.1:8188")
 * @param {string} params.promptId - The prompt ID returned from POST /prompt
 * @param {object} [params.options]
 * @param {number} [params.options.pollIntervalMs] - Poll interval in ms (default: 2000)
 * @param {number} [params.options.timeoutMs] - Total timeout in ms (default: 180000)
 * @param {function} [params.options.log] - Log function
 * @param {function} [params.options.shouldCancel] - Cancel check function
 * @param {AbortSignal} [params.options.signal] - Abort signal
 * @param {object} [params.helpers]
 * @param {function} [params.helpers.fetchImpl] - Custom fetch implementation
 * @param {function} [params.helpers.sleep] - Custom sleep function
 * @param {function} [params.helpers.throwIfCancelled] - Cancel check helper
 * @param {function} [params.helpers.parseJsonResponse] - Response parser
 * @param {function} [params.helpers.toMessage] - Error message extractor
 * @returns {Promise<object>} History entry: { outputs: { node_id: { images: [...] } } }
 */
async function pollWorkflowOutputCore(params) {
  var serverUrl = params.serverUrl || "http://127.0.0.1:8188";
  var promptId = params.promptId;
  var options = params.options || {};
  var helpers = params.helpers || {};

  var pollIntervalMs = Math.max(500, Number(options.pollIntervalMs) || 2000);
  var timeoutMs = Math.max(5000, Number(options.timeoutMs) || 180000);
  var start = Date.now();

  var safeFetch = typeof helpers.fetchImpl === "function" ? helpers.fetchImpl : (typeof fetch !== "undefined" ? fetch : null);
  if (!safeFetch) {
    throw new Error("No fetch implementation available");
  }

  var safeSleep = typeof helpers.sleep === "function" ? helpers.sleep : function (ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  };

  var safeThrowIfCancelled = typeof helpers.throwIfCancelled === "function" ? helpers.throwIfCancelled : function () {};
  var safeParseJson = typeof helpers.parseJsonResponse === "function" ? helpers.parseJsonResponse : async function (r) {
    try { return await r.json(); } catch (_) { return null; }
  };
  var safeToMessage = typeof helpers.toMessage === "function" ? helpers.toMessage : function (r, f) { return f || "Unknown error"; };
  var log = typeof options.log === "function" ? options.log : function () {};

  var historyUrl = serverUrl.replace(/\/+$/, "") + "/history/" + encodeURIComponent(promptId);

  while (Date.now() - start < timeoutMs) {
    safeThrowIfCancelled(options);

    try {
      var response = await safeFetch(historyUrl, {
        method: "GET",
        signal: options.signal
      });

      safeThrowIfCancelled(options);

      if (!response.ok) {
        var errorText = "";
        try { errorText = await response.text(); } catch (_) {}
        log("History poll: HTTP " + response.status + " - " + errorText, "warn");
        await safeSleep(pollIntervalMs);
        safeThrowIfCancelled(options);
        continue;
      }

      var history = await safeParseJson(response);
      safeThrowIfCancelled(options);

      if (!history || typeof history !== "object") {
        log("History poll: empty response, retrying...", "info");
        await safeSleep(pollIntervalMs);
        safeThrowIfCancelled(options);
        continue;
      }

      // /history/{prompt_id} returns the history entry directly: { prompt_id: { outputs: {...} } }
      // Or it might return the entry keyed by prompt_id
      var entry = history[promptId] || history;

      if (!entry || typeof entry !== "object") {
        log("History poll: no entry for " + promptId + ", retrying...", "info");
        await safeSleep(pollIntervalMs);
        safeThrowIfCancelled(options);
        continue;
      }

      // Check for errors in the entry
      if (entry.error) {
        throw new Error("Prompt execution error: " + JSON.stringify(entry.error));
      }

      // Check if outputs exist (meaning the prompt is complete)
      if (entry.outputs && typeof entry.outputs === "object") {
        log("Prompt " + promptId + " completed successfully", "info");
        return entry;
      }

      // Check status if available
      if (entry.status && entry.status.completed === true) {
        log("Prompt " + promptId + " completed (via status)", "info");
        return entry;
      }

      // Still running
      var statusMsg = entry.status ? (entry.status.completed ? "completed" : "running") : "processing";
      log("History poll: " + promptId + " status=" + statusMsg + " elapsed=" + (Date.now() - start) + "ms", "info");

      await safeSleep(pollIntervalMs);
      safeThrowIfCancelled(options);
    } catch (error) {
      if (error && error.code === COMFYUI_ERROR_CODES.RUN_CANCELLED) throw error;

      // If the fetch itself fails (network error, etc.), retry
      log("History poll error: " + error.message, "warn");
      await safeSleep(pollIntervalMs);
      safeThrowIfCancelled(options);
    }
  }

  // Timeout
  var timeoutErr = new Error("Poll timeout: prompt " + promptId + " did not complete within " + timeoutMs + "ms");
  timeoutErr.code = COMFYUI_ERROR_CODES.POLL_TIMEOUT;
  throw timeoutErr;
}

/**
 * Extract output image filenames from a completed history entry.
 *
 * @param {object} historyEntry - The entry from /history/{prompt_id}
 * @returns {Array<{ filename: string, subfolder: string, type: string }>}
 */
function extractOutputImages(historyEntry) {
  var images = [];

  if (!historyEntry || !historyEntry.outputs || typeof historyEntry.outputs !== "object") {
    return images;
  }

  var nodeIds = Object.keys(historyEntry.outputs);
  for (var i = 0; i < nodeIds.length; i++) {
    var nodeOutput = historyEntry.outputs[nodeIds[i]];
    if (!nodeOutput || !nodeOutput.images || !Array.isArray(nodeOutput.images)) continue;

    for (var j = 0; j < nodeOutput.images.length; j++) {
      var img = nodeOutput.images[j];
      if (img && img.filename) {
        images.push({
          filename: img.filename,
          subfolder: img.subfolder || "",
          type: img.type || "output"
        });
      }
    }
  }

  return images;
}

module.exports = {
  pollWorkflowOutputCore: pollWorkflowOutputCore,
  extractOutputImages: extractOutputImages
};
