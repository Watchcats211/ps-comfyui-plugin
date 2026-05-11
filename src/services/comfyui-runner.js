var COMFYUI_ERROR_CODES = require('./comfyui-error-codes').COMFYUI_ERROR_CODES;

/**
 * Upload an image file to ComfyUI's /upload/image endpoint.
 * Used before running a workflow that has LoadImage nodes.
 *
 * @param {object} params
 * @param {string} params.serverUrl - ComfyUI server URL
 * @param {*} params.imageData - Image data (ArrayBuffer, Blob, or base64 string)
 * @param {string} params.fileName - Desired filename (e.g. "pixelrunner_input.png")
 * @param {string} [params.imageType] - "input" (default) or "output"
 * @param {object} [params.options]
 * @param {AbortSignal} [params.options.signal]
 * @param {object} [params.helpers]
 * @param {function} [params.helpers.fetchImpl]
 * @param {function} [params.helpers.parseJsonResponse]
 * @param {function} [params.helpers.toMessage]
 * @returns {Promise<{ name: string, subfolder: string, type: string }>}
 */
async function uploadImage(params) {
  var serverUrl = params.serverUrl || "http://127.0.0.1:8188";
  var imageData = params.imageData;
  var fileName = params.fileName || "pixelrunner_input.png";
  var imageType = params.imageType || "input";
  var options = params.options || {};
  var helpers = params.helpers || {};

  var safeFetch = typeof helpers.fetchImpl === "function" ? helpers.fetchImpl : (typeof fetch !== "undefined" ? fetch : null);
  if (!safeFetch) throw new Error("No fetch implementation available");

  var safeParseJson = typeof helpers.parseJsonResponse === "function" ? helpers.parseJsonResponse : async function (r) {
    try { return await r.json(); } catch (_) { return null; }
  };
  var safeToMessage = typeof helpers.toMessage === "function" ? helpers.toMessage : function (r, f) { return f || "Upload failed"; };

  var uploadUrl = serverUrl.replace(/\/+$/, "") + "/upload/image";

  var formData = new FormData();
  formData.append("image", imageData, fileName);
  formData.append("type", imageType);
  formData.append("subfolder", "");
  formData.append("overwrite", "true");

  var response = await safeFetch(uploadUrl, {
    method: "POST",
    body: formData,
    signal: options.signal
  });

  if (!response.ok) {
    var errMsg = "Image upload failed (HTTP " + response.status + ")";
    try {
      var errBody = await safeParseJson(response);
      if (errBody) errMsg = safeToMessage(errBody, errMsg);
    } catch (_) {}
    var err = new Error(errMsg);
    err.code = COMFYUI_ERROR_CODES.IMAGE_UPLOAD_FAILED;
    throw err;
  }

  var result = await safeParseJson(response);
  if (!result || !result.name) {
    var err = new Error("Image upload response missing filename");
    err.code = COMFYUI_ERROR_CODES.IMAGE_UPLOAD_FAILED;
    throw err;
  }

  return {
    name: result.name,
    subfolder: result.subfolder || "",
    type: result.type || imageType
  };
}

/**
 * Submit a workflow to ComfyUI's /prompt endpoint.
 *
 * @param {object} params
 * @param {string} params.serverUrl - ComfyUI server URL
 * @param {object} params.workflowJson - The raw workflow JSON: { node_id: { class_type, inputs: {...} } }
 * @param {object} params.inputValues - User input values keyed by "node_{nodeId}_{fieldName}"
 * @param {object} [params.nodeMap] - Node map from parseWorkflowInputs, maps key → { nodeId, fieldName }
 * @param {object|null} [params.uploadedImage] - Result of uploadImage: { name, subfolder, type } or null
 * @param {object} [params.options]
 * @param {AbortSignal} [params.options.signal]
 * @param {function} [params.options.log]
 * @param {object} [params.helpers]
 * @param {function} [params.helpers.fetchImpl]
 * @param {function} [params.helpers.parseJsonResponse]
 * @param {function} [params.helpers.toMessage]
 * @param {function} [params.helpers.throwIfCancelled]
 * @returns {Promise<string>} The prompt_id from ComfyUI
 */
async function submitWorkflowCore(params) {
  var serverUrl = params.serverUrl || "http://127.0.0.1:8188";
  var workflowJson = params.workflowJson;
  var inputValues = params.inputValues || {};
  var nodeMap = params.nodeMap || {};
  var uploadedImage = params.uploadedImage || null;
  var options = params.options || {};
  var helpers = params.helpers || {};

  var safeFetch = typeof helpers.fetchImpl === "function" ? helpers.fetchImpl : (typeof fetch !== "undefined" ? fetch : null);
  if (!safeFetch) throw new Error("No fetch implementation available");

  var safeParseJson = typeof helpers.parseJsonResponse === "function" ? helpers.parseJsonResponse : async function (r) {
    try { return await r.json(); } catch (_) { return null; }
  };
  var safeToMessage = typeof helpers.toMessage === "function" ? helpers.toMessage : function (r, f) { return f || "Unknown error"; };
  var safeThrowIfCancelled = typeof helpers.throwIfCancelled === "function" ? helpers.throwIfCancelled : function () {};
  var log = typeof options.log === "function" ? options.log : function () {};

  if (!workflowJson || typeof workflowJson !== "object") {
    var err = new Error("Invalid workflow JSON");
    err.code = COMFYUI_ERROR_CODES.INPUT_INJECTION_FAILED;
    throw err;
  }

  // Deep clone the workflow so we don't mutate the original
  var injectedWorkflow = JSON.parse(JSON.stringify(workflowJson));

  // ----------------------------------------------------------
  // Step 1: Inject uploaded image into LoadImage nodes
  // ----------------------------------------------------------
  if (uploadedImage && uploadedImage.name) {
    var nodeIds = Object.keys(injectedWorkflow);
    var injectedCount = 0;
    for (var i = 0; i < nodeIds.length; i++) {
      var nid = nodeIds[i];
      var node = injectedWorkflow[nid];
      if (node && (node.class_type === "LoadImage" || node.class_type === "LoadImageMask")) {
        if (node.inputs && typeof node.inputs === "object") {
          node.inputs.image = uploadedImage.name;
          node.inputs.type = uploadedImage.type || "input";
          if (uploadedImage.subfolder) {
            node.inputs.subfolder = uploadedImage.subfolder;
          }
          injectedCount++;
          log("Injected uploaded image into " + node.class_type + " node " + nid, "info");
        }
      }
    }
    if (injectedCount === 0) {
      log("No LoadImage nodes found to inject uploaded image", "warn");
    }
  }

  // ----------------------------------------------------------
  // Step 2: Inject user input values
  // ----------------------------------------------------------
  var inputKeys = Object.keys(inputValues);
  for (var k = 0; k < inputKeys.length; k++) {
    safeThrowIfCancelled(options);

    var key = inputKeys[k];
    var value = inputValues[key];

    // Skip null/undefined
    if (value === undefined || value === null) continue;

    // Look up the node mapping
    var mapping = nodeMap[key];

    if (mapping) {
      // We have a nodeMap entry from the parser
      var nodeId = mapping.nodeId;
      var fieldName = mapping.fieldName;
      var classType = mapping.classType;

      if (injectedWorkflow[nodeId] && injectedWorkflow[nodeId].inputs) {
        // For text inputs, make sure value is a string
        // For number inputs, coerce to number
        // For select, keep as string
        var coercedValue = value;

        // Check if this is a number field
        if (typeof value === "string" && value.trim() !== "") {
          var numVal = Number(value);
          if (!isNaN(numVal) && isFinite(numVal)) {
            // Keep as number for numeric fields (seed, steps, cfg, etc.)
            var numericFields = ["seed", "steps", "cfg", "denoise", "width", "height",
              "batch_size", "strength_model", "strength_clip"];
            if (numericFields.indexOf(fieldName) !== -1) {
              coercedValue = numVal;
            }
          }
        }

        injectedWorkflow[nodeId].inputs[fieldName] = coercedValue;
        log("Injected " + classType + "." + fieldName + " = " + JSON.stringify(coercedValue), "info");
      }
    } else {
      // Fallback: try to parse key format "node_{nodeId}_{fieldName}"
      var parts = key.split("_");
      if (parts.length >= 3 && parts[0] === "node") {
        // nodeId could have underscores, but first part after "node" is nodeId start
        // Actually nodeId is everything between first and second underscore
        var firstUnderscore = key.indexOf("_");
        var secondUnderscore = key.indexOf("_", firstUnderscore + 1);
        if (firstUnderscore !== -1 && secondUnderscore !== -1) {
          var fallbackNodeId = key.substring(firstUnderscore + 1, secondUnderscore);
          var fallbackField = key.substring(secondUnderscore + 1);

          if (injectedWorkflow[fallbackNodeId] && injectedWorkflow[fallbackNodeId].inputs) {
            if (injectedWorkflow[fallbackNodeId].inputs[fallbackField] !== undefined) {
              injectedWorkflow[fallbackNodeId].inputs[fallbackField] = value;
              log("Injected (fallback) node " + fallbackNodeId + "." + fallbackField + " = " + JSON.stringify(value), "info");
            }
          }
        }
      }
    }
  }

  // ----------------------------------------------------------
  // Step 3: Build the prompt payload
  // ----------------------------------------------------------
  var promptPayload = {
    prompt: injectedWorkflow
  };

  // If the workflow includes a "3" node or similar structure with client_id,
  // we can optionally add extra_data
  // ComfyUI expects: { "prompt": {...} }

  // ----------------------------------------------------------
  // Step 4: POST to /prompt
  // ----------------------------------------------------------
  var promptUrl = serverUrl.replace(/\/+$/, "") + "/prompt";

  safeThrowIfCancelled(options);

  log("Submitting workflow to " + promptUrl, "info");

  var response = await safeFetch(promptUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(promptPayload),
    signal: options.signal
  });

  safeThrowIfCancelled(options);

  var result = await safeParseJson(response);
  safeThrowIfCancelled(options);

  if (!response.ok) {
    var errMsg = "Prompt submission failed (HTTP " + response.status + ")";
    if (result) {
      errMsg = safeToMessage(result, errMsg);
      // ComfyUI usually returns error details in a specific format
      if (result.error) {
        errMsg = "ComfyUI error: " + JSON.stringify(result.error);
      }
    }
    var err = new Error(errMsg);
    err.code = COMFYUI_ERROR_CODES.PROMPT_SUBMIT_FAILED;
    err.responseStatus = response.status;
    err.responseBody = result;
    throw err;
  }

  if (!result || !result.prompt_id) {
    var err = new Error("Prompt submission response missing prompt_id");
    err.code = COMFYUI_ERROR_CODES.PROMPT_SUBMIT_FAILED;
    err.responseBody = result;
    throw err;
  }

  log("Prompt submitted successfully, prompt_id=" + result.prompt_id, "info");
  return result.prompt_id;
}

module.exports = {
  submitWorkflowCore: submitWorkflowCore,
  uploadImage: uploadImage
};
