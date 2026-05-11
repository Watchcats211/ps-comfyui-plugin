var runSettings = require("../../domain/policies/run-settings-policy");
var normalizeUploadTargetBytes = runSettings.normalizeUploadTargetBytes;
var normalizeUploadHardLimitBytes = runSettings.normalizeUploadHardLimitBytes;
var classifyUploadRiskByBytes = runSettings.classifyUploadRiskByBytes;
var normalizeUploadCompressFormat = runSettings.normalizeUploadCompressFormat;

function toMessage(error) {
  return error && error.message ? error.message : String(error || "unknown error");
}

function normalizeCaptureContext(value) {
  if (!value || typeof value !== "object") return null;
  var documentId = Number(value.documentId);
  if (!Number.isFinite(documentId) || documentId <= 0) return null;
  return {
    documentId: Math.floor(documentId),
    documentTitle: String(value.documentTitle || ""),
    capturedAt: Number(value.capturedAt) || Date.now()
  };
}

function normalizeBitDepth(value) {
  var num = Number(value);
  if (Number.isFinite(num) && num > 0) return Math.floor(num);
  var marker = String(value || "");
  var matched = marker.match(/(\d+)/);
  if (matched) return Math.floor(Number(matched[1]) || 0) || null;
  return null;
}

function normalizeSourceMeta(capture) {
  var meta = capture && capture.sourceMeta && typeof capture.sourceMeta === "object" ? capture.sourceMeta : {};
  var bytes = Math.max(
    0,
    Number(meta.bytes) ||
      (capture && capture.arrayBuffer instanceof ArrayBuffer ? capture.arrayBuffer.byteLength : 0) ||
      0
  );
  return {
    mime: String(meta.mime || "image/png"),
    bytes: bytes,
    width: Math.max(1, Number(meta.width) || 1),
    height: Math.max(1, Number(meta.height) || 1),
    bitDepth: normalizeBitDepth(meta.bitDepth)
  };
}

function resolveUploadLimits(settings) {
  if (settings === undefined) settings = {};
  var source = settings && typeof settings === "object" ? settings : {};
  var targetBytes = normalizeUploadTargetBytes(source.uploadTargetBytes, 9_000_000);
  var hardLimitBytes = normalizeUploadHardLimitBytes(source.uploadHardLimitBytes, 10_000_000, targetBytes);
  return { targetBytes: targetBytes, hardLimitBytes: hardLimitBytes };
}

function buildUploadMeta(sourceMeta, settings) {
  if (settings === undefined) settings = {};
  var limits = resolveUploadLimits(settings);
  var bytes = Math.max(0, Number(sourceMeta && sourceMeta.bytes) || 0);
  return {
    mime: String((sourceMeta && sourceMeta.mime) || "image/png"),
    bytes: bytes,
    width: Math.max(1, Number((sourceMeta && sourceMeta.width) || 1)),
    height: Math.max(1, Number((sourceMeta && sourceMeta.height) || 1)),
    bitDepth: normalizeBitDepth(sourceMeta && sourceMeta.bitDepth),
    risk: classifyUploadRiskByBytes(bytes, limits.targetBytes, limits.hardLimitBytes)
  };
}

function buildBitDepthHint(bitDepth) {
  var normalized = normalizeBitDepth(bitDepth);
  if (!normalized) return "";
  if (normalized > 8) return "当前图像位深为 " + normalized + "-bit，可能影响上传成功率。";
  return "当前图像位深为 " + normalized + "-bit。";
}

async function captureImageInput(options) {
  if (options === undefined) options = {};
  var ps = options.ps;
  var log = options.log;
  var previousValue = options.previousValue;
  var revokePreviewUrl = typeof options.revokePreviewUrl === "function" ? options.revokePreviewUrl : null;
  var createPreviewUrlFromBuffer = options.createPreviewUrlFromBuffer;
  var captureMode = options.captureMode || "selection";
  var getUploadSettings = typeof options.getUploadSettings === "function"
    ? options.getUploadSettings
    : function () { return options.uploadSettings || {}; };

  if (!ps || typeof ps.captureSelection !== "function") {
    throw new Error("captureImageInput requires ps.captureSelection");
  }
  if (typeof createPreviewUrlFromBuffer !== "function") {
    throw new Error("captureImageInput requires createPreviewUrlFromBuffer");
  }

  // Check if layer mode is supported
  if (captureMode === "layer" && typeof ps.captureLayer !== "function") {
    if (typeof log === "function") {
      log("Layer capture not supported by this PS environment, falling back to canvas capture", "warn");
    }
    captureMode = "selection";
  }

  try {
    var capture;
    if (captureMode === "layer") {
      capture = await ps.captureLayer({ log: log });
    } else {
      capture = await ps.captureSelection({ log: log });
    }

    if (!capture || !capture.arrayBuffer) {
      return {
        ok: false,
        reason: "empty"
      };
    }

    if (revokePreviewUrl) revokePreviewUrl(previousValue);
    var previewUrl = createPreviewUrlFromBuffer(capture.arrayBuffer);
    var uploadSettings = getUploadSettings() || {};
    var sourceMeta = normalizeSourceMeta(capture);
    var uploadMeta = buildUploadMeta(sourceMeta, uploadSettings);
    var compressionFormat = normalizeUploadCompressFormat(uploadSettings.uploadCompressFormat, "jpeg");

    // Build result value, preserving capture meta for layer mode
    var resultValue = {
      arrayBuffer: capture.arrayBuffer,
      previewUrl: previewUrl,
      captureContext: normalizeCaptureContext(capture.captureContext),
      sourceMeta: sourceMeta,
      uploadMeta: uploadMeta,
      bitDepthHint: buildBitDepthHint(sourceMeta.bitDepth),
      compressionTrace: {
        applied: false,
        format: compressionFormat,
        quality: null,
        maxEdge: null,
        attempts: 0,
        durationMs: 0,
        beforeBytes: sourceMeta.bytes,
        afterBytes: sourceMeta.bytes,
        outcome: "not-applied"
      },
      captureMode: captureMode
    };

    // Include layer bounds info if available
    if (captureMode === "layer" && capture.layerBounds) {
      resultValue.layerBounds = {
        left: Number(capture.layerBounds.left),
        top: Number(capture.layerBounds.top),
        right: Number(capture.layerBounds.right),
        bottom: Number(capture.layerBounds.bottom)
      };
      if (capture.layerName) {
        resultValue.layerName = String(capture.layerName);
      }
    }

    return {
      ok: true,
      value: resultValue,
      selectionBounds: capture.selectionBounds || null
    };
  } catch (error) {
    return {
      ok: false,
      reason: "error",
      message: toMessage(error)
    };
  }
}

module.exports = {
  captureImageInput: captureImageInput
};
