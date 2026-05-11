var STORAGE_KEYS = require("../config").STORAGE_KEYS;
var DEFAULT_SETTINGS = require("../config").DEFAULT_SETTINGS;
var DEFAULT_PROMPT_TEMPLATES = require("../config").DEFAULT_PROMPT_TEMPLATES;
var DEFAULT_SERVER_URL = require("../config").DEFAULT_SERVER_URL;
var generateId = require("../utils").generateId;
var safeJsonParse = require("../utils").safeJsonParse;
var normalizeAppId = require("../utils").normalizeAppId;
var inferInputType = require("../utils").inferInputType;
var normalizeCloudConcurrentJobs = require("../domain/policies/run-settings-policy").normalizeCloudConcurrentJobs;
var normalizeUploadRetryCount = require("../domain/policies/run-settings-policy").normalizeUploadRetryCount;
var normalizeUploadTargetBytes = require("../domain/policies/run-settings-policy").normalizeUploadTargetBytes;
var normalizeUploadHardLimitBytes = require("../domain/policies/run-settings-policy").normalizeUploadHardLimitBytes;
var normalizeUploadAutoCompressEnabled = require("../domain/policies/run-settings-policy").normalizeUploadAutoCompressEnabled;
var normalizeUploadCompressFormat = require("../domain/policies/run-settings-policy").normalizeUploadCompressFormat;

var PASTE_STRATEGY_CHOICES = ["normal", "smart", "smartEnhanced"];
var SETTINGS_SCHEMA_VERSION = 6;
var PROMPT_TEMPLATE_BUNDLE_FORMAT = "comfyui.prompt-templates";
var PROMPT_TEMPLATE_BUNDLE_VERSION = 1;
var LEGACY_PASTE_STRATEGY_MAP = {
  stretch: "normal",
  contain: "normal",
  cover: "normal",
  alphaTrim: "smart",
  edgeAuto: "smart"
};

function toPositiveInteger(value, fallback) {
  if (fallback === undefined) fallback = 0;
  var num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return fallback;
  return Math.floor(num);
}

function normalizePollInterval(value) {
  var num = Number(value);
  if (!Number.isFinite(num)) return DEFAULT_SETTINGS.pollInterval;
  return Math.max(1, Math.min(15, Math.floor(num)));
}

function normalizeTimeout(value) {
  var num = Number(value);
  if (!Number.isFinite(num)) return DEFAULT_SETTINGS.timeout;
  return Math.max(10, Math.min(600, Math.floor(num)));
}

function normalizePasteStrategy(value) {
  var mapped = LEGACY_PASTE_STRATEGY_MAP[value] || value;
  return PASTE_STRATEGY_CHOICES.indexOf(mapped) !== -1 ? mapped : DEFAULT_SETTINGS.pasteStrategy;
}

function readJson(key, fallback) {
  var raw = localStorage.getItem(key);
  if (!raw) return fallback;
  return safeJsonParse(raw, fallback);
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

// SERVER URL
function getServerUrl() {
  return localStorage.getItem(STORAGE_KEYS.SERVER_URL) || DEFAULT_SERVER_URL;
}

function saveServerUrl(url) {
  localStorage.setItem(STORAGE_KEYS.SERVER_URL, String(url || DEFAULT_SERVER_URL).trim().replace(/\/+$/, ""));
}

// SETTINGS
function getSettings() {
  var rawValue = readJson(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
  var value = rawValue && typeof rawValue === "object" ? rawValue : {};
  var uploadRetryCount = normalizeUploadRetryCount(value.uploadRetryCount, DEFAULT_SETTINGS.uploadRetryCount);
  var uploadTargetBytes = normalizeUploadTargetBytes(value.uploadTargetBytes, DEFAULT_SETTINGS.uploadTargetBytes);
  var uploadHardLimitBytes = normalizeUploadHardLimitBytes(value.uploadHardLimitBytes, DEFAULT_SETTINGS.uploadHardLimitBytes, uploadTargetBytes);
  var uploadAutoCompressEnabled = normalizeUploadAutoCompressEnabled(value.uploadAutoCompressEnabled, DEFAULT_SETTINGS.uploadAutoCompressEnabled);
  var uploadCompressFormat = normalizeUploadCompressFormat(value.uploadCompressFormat, DEFAULT_SETTINGS.uploadCompressFormat);
  var pasteStrategy = normalizePasteStrategy(value.pasteStrategy);
  var timeout = normalizeTimeout(value.timeout);
  var cloudConcurrentJobs = normalizeCloudConcurrentJobs(value.cloudConcurrentJobs, DEFAULT_SETTINGS.cloudConcurrentJobs);
  var schemaVersion = toPositiveInteger(value.schemaVersion, 0);
  var shouldPersistMigration = false;

  if (schemaVersion < SETTINGS_SCHEMA_VERSION) {
    if (timeout < DEFAULT_SETTINGS.timeout) timeout = DEFAULT_SETTINGS.timeout;
    if (schemaVersion < 5) uploadRetryCount = DEFAULT_SETTINGS.uploadRetryCount;
    if (schemaVersion < 6) {
      uploadTargetBytes = DEFAULT_SETTINGS.uploadTargetBytes;
      uploadHardLimitBytes = DEFAULT_SETTINGS.uploadHardLimitBytes;
      uploadAutoCompressEnabled = DEFAULT_SETTINGS.uploadAutoCompressEnabled;
      uploadCompressFormat = DEFAULT_SETTINGS.uploadCompressFormat;
    }
    shouldPersistMigration = true;
  }

  var normalized = {
    pollInterval: normalizePollInterval(value.pollInterval),
    timeout: timeout,
    uploadRetryCount: uploadRetryCount,
    uploadTargetBytes: uploadTargetBytes,
    uploadHardLimitBytes: uploadHardLimitBytes,
    uploadAutoCompressEnabled: uploadAutoCompressEnabled,
    uploadCompressFormat: uploadCompressFormat,
    pasteStrategy: pasteStrategy,
    cloudConcurrentJobs: cloudConcurrentJobs
  };

  if (shouldPersistMigration) {
    normalized.schemaVersion = SETTINGS_SCHEMA_VERSION;
    writeJson(STORAGE_KEYS.SETTINGS, normalized);
  }

  return normalized;
}

function saveSettings(settings) {
  var uploadRetryCount = normalizeUploadRetryCount(settings.uploadRetryCount, DEFAULT_SETTINGS.uploadRetryCount);
  var uploadTargetBytes = normalizeUploadTargetBytes(settings.uploadTargetBytes, DEFAULT_SETTINGS.uploadTargetBytes);
  var uploadHardLimitBytes = normalizeUploadHardLimitBytes(settings.uploadHardLimitBytes, DEFAULT_SETTINGS.uploadHardLimitBytes, uploadTargetBytes);
  var uploadAutoCompressEnabled = normalizeUploadAutoCompressEnabled(settings.uploadAutoCompressEnabled, DEFAULT_SETTINGS.uploadAutoCompressEnabled);
  var uploadCompressFormat = normalizeUploadCompressFormat(settings.uploadCompressFormat, DEFAULT_SETTINGS.uploadCompressFormat);
  var pasteStrategy = normalizePasteStrategy(settings.pasteStrategy);

  writeJson(STORAGE_KEYS.SETTINGS, {
    pollInterval: normalizePollInterval(settings.pollInterval),
    timeout: normalizeTimeout(settings.timeout),
    uploadRetryCount: uploadRetryCount,
    uploadTargetBytes: uploadTargetBytes,
    uploadHardLimitBytes: uploadHardLimitBytes,
    uploadAutoCompressEnabled: uploadAutoCompressEnabled,
    uploadCompressFormat: uploadCompressFormat,
    pasteStrategy: pasteStrategy,
    cloudConcurrentJobs: normalizeCloudConcurrentJobs(settings.cloudConcurrentJobs, DEFAULT_SETTINGS.cloudConcurrentJobs),
    schemaVersion: SETTINGS_SCHEMA_VERSION
  });
}

// WORKFLOWS (was AiApps)
function getWorkflows() {
  var workflows = readJson(STORAGE_KEYS.WORKFLOWS, []);
  return Array.isArray(workflows) ? workflows : [];
}

function saveWorkflows(workflows) {
  writeJson(STORAGE_KEYS.WORKFLOWS, Array.isArray(workflows) ? workflows : []);
}

function addWorkflow(workflowData) {
  var list = getWorkflows();
  var item = {
    id: generateId(),
    name: String(workflowData.name || "未命名工作流"),
    description: String(workflowData.description || ""),
    inputs: Array.isArray(workflowData.inputs) ? workflowData.inputs : [],
    nodeMap: workflowData.nodeMap || {},
    workflowJson: workflowData.workflowJson || null,
    thumbnail: workflowData.thumbnail || "",
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
  list.push(item);
  saveWorkflows(list);
  return item.id;
}

function updateWorkflow(id, workflowData) {
  var list = getWorkflows();
  var idx = -1;
  for (var i = 0; i < list.length; i++) {
    if (list[i].id === id) { idx = i; break; }
  }
  if (idx === -1) return false;
  list[idx].name = String(workflowData.name !== undefined ? workflowData.name : list[idx].name);
  list[idx].description = String(workflowData.description !== undefined ? workflowData.description : list[idx].description);
  if (Array.isArray(workflowData.inputs)) list[idx].inputs = workflowData.inputs;
  if (workflowData.nodeMap) list[idx].nodeMap = workflowData.nodeMap;
  if (workflowData.workflowJson) list[idx].workflowJson = workflowData.workflowJson;
  if (workflowData.thumbnail !== undefined) list[idx].thumbnail = String(workflowData.thumbnail);
  list[idx].updatedAt = Date.now();
  saveWorkflows(list);
  return true;
}

function deleteWorkflow(id) {
  var list = getWorkflows();
  var next = [];
  for (var i = 0; i < list.length; i++) {
    if (list[i].id !== id) next.push(list[i]);
  }
  if (next.length === list.length) return false;
  saveWorkflows(next);
  return true;
}

// PROMPT TEMPLATES (same as original)
function getPromptTemplates() {
  var value = readJson(STORAGE_KEYS.PROMPT_TEMPLATES, DEFAULT_PROMPT_TEMPLATES);
  var sourceList = Array.isArray(value) && value.length > 0 ? value : DEFAULT_PROMPT_TEMPLATES;
  var normalized = normalizePromptTemplates(sourceList);
  if (normalized.length === 0) {
    return normalizePromptTemplates(DEFAULT_PROMPT_TEMPLATES);
  }
  if (!isSamePromptTemplateList(sourceList, normalized)) {
    writeJson(STORAGE_KEYS.PROMPT_TEMPLATES, normalized);
  }
  return normalized;
}

function savePromptTemplates(templates) {
  var normalized = normalizePromptTemplates(templates);
  writeJson(STORAGE_KEYS.PROMPT_TEMPLATES, normalized);
}

function addPromptTemplate(template) {
  var list = getPromptTemplates();
  list.push({
    id: template && template.id ? String(template.id) : generateId(),
    title: String((template && template.title) || "").trim(),
    content: String((template && template.content) || ""),
    createdAt: toPositiveInteger(template && template.createdAt, Date.now())
  });
  savePromptTemplates(list);
}

function deletePromptTemplate(id) {
  var list = getPromptTemplates();
  var next = [];
  for (var i = 0; i < list.length; i++) {
    if (list[i].id !== id) next.push(list[i]);
  }
  if (next.length === list.length) return false;
  savePromptTemplates(next);
  return true;
}

function normalizePromptTemplate(source, index, seenIds) {
  if (index === undefined) index = 0;
  if (seenIds === undefined) seenIds = new Set();
  var safeSource = source && typeof source === "object" ? source : {};
  var title = String(safeSource.title || "").trim();
  var content = String(safeSource.content == null ? "" : safeSource.content);
  if (!title || !content) return null;

  var id = String(safeSource.id || "").trim();
  if (!id || seenIds.has(id)) id = generateId();
  seenIds.add(id);

  var now = Date.now();
  var createdAt = toPositiveInteger(safeSource.createdAt, now + index);
  var normalized = {
    id: id,
    title: title,
    content: content,
    createdAt: createdAt
  };
  return normalized;
}

function normalizePromptTemplates(templates) {
  var list = Array.isArray(templates) ? templates : [];
  var seenIds = new Set();
  var normalized = [];
  for (var i = 0; i < list.length; i++) {
    var next = normalizePromptTemplate(list[i], i, seenIds);
    if (next) normalized.push(next);
  }
  return normalized;
}

function isSamePromptTemplateList(sourceList, normalizedList) {
  if (!Array.isArray(sourceList) || !Array.isArray(normalizedList)) return false;
  if (sourceList.length !== normalizedList.length) return false;
  for (var i = 0; i < sourceList.length; i++) {
    var source = sourceList[i] && typeof sourceList[i] === "object" ? sourceList[i] : {};
    var normalized = normalizedList[i] && typeof normalizedList[i] === "object" ? normalizedList[i] : {};
    if (String(source.id || "").trim() !== String(normalized.id || "").trim()) return false;
    if (String(source.title || "").trim() !== String(normalized.title || "")) return false;
    var sourceContent = String(source.content == null ? "" : source.content);
    var normContent = String(normalized.content || "");
    if (sourceContent !== normContent) return false;
  }
  return true;
}

function buildPromptTemplatesBundle() {
  var templates = getPromptTemplates().map(function(t) {
    return { id: t.id, title: t.title, content: t.content, createdAt: t.createdAt };
  });
  return {
    format: PROMPT_TEMPLATE_BUNDLE_FORMAT,
    version: PROMPT_TEMPLATE_BUNDLE_VERSION,
    exportedAt: new Date().toISOString(),
    templates: templates
  };
}

function parsePromptTemplatesBundle(payload) {
  var parsed = payload;
  if (typeof payload === "string") {
    parsed = safeJsonParse(payload, null);
  }
  if (!parsed) throw new Error("JSON 解析失败");

  var templatesSource = null;
  if (Array.isArray(parsed)) {
    templatesSource = parsed;
  } else if (parsed && typeof parsed === "object" && Array.isArray(parsed.templates)) {
    if (parsed.format && String(parsed.format) !== PROMPT_TEMPLATE_BUNDLE_FORMAT) {
      throw new Error("不支持的模板格式: " + parsed.format);
    }
    templatesSource = parsed.templates;
  }

  if (!Array.isArray(templatesSource)) {
    throw new Error("JSON 文件中未找到 templates 数组");
  }

  var templates = normalizePromptTemplates(templatesSource);
  if (templates.length === 0) {
    throw new Error("未解析到可导入的模板（需要包含 title 与 content）");
  }
  return templates;
}

function migrateLegacyWorkflows(log) {
  var current = getWorkflows();
  if (current.length > 0) return;

  var legacyKeys = Array.isArray(STORAGE_KEYS.LEGACY_WORKFLOWS) ? STORAGE_KEYS.LEGACY_WORKFLOWS : [];
  for (var ki = 0; ki < legacyKeys.length; ki++) {
    var legacyKey = legacyKeys[ki];
    var legacyItems = readJson(legacyKey, []);
    if (!Array.isArray(legacyItems) || legacyItems.length === 0) continue;

    var converted = [];
    for (var ai = 0; ai < legacyItems.length; ai++) {
      var app = legacyItems[ai];
      var wfId = normalizeAppId(app.appId || app.workflowId || app.id || "");
      if (!wfId) continue;
      var rawInputs = Array.isArray(app.inputs) ? app.inputs : (Array.isArray(app.params) ? app.params : []);
      var inputs = [];
      for (var ii = 0; ii < rawInputs.length; ii++) {
        var inp = rawInputs[ii];
        if (!inp || typeof inp !== "object") continue;
        var key = String(inp.key || inp.paramKey || inp.fieldName || inp.name || ("param_" + (ii + 1))).trim();
        if (!key) continue;
        inputs.push({
          key: key,
          name: String(inp.label || inp.title || inp.name || key).trim(),
          label: String(inp.label || inp.title || inp.name || key).trim(),
          type: inferInputType(inp.type || inp.fieldType),
          required: inp.required !== false,
          default: inp.default,
          options: Array.isArray(inp.options) ? inp.options.slice() : undefined
        });
      }
      converted.push({
        id: generateId(),
        name: String(app.name || app.title || ("工作流 " + (ai + 1))),
        description: String(app.description || ""),
        inputs: inputs,
        nodeMap: {},
        workflowJson: app.workflowJson || null,
        createdAt: Date.now(),
        updatedAt: Date.now()
      });
    }

    if (converted.length > 0) {
      saveWorkflows(converted);
      if (typeof log === "function") log("已迁移 " + converted.length + " 个工作流", "success");
      return;
    }
  }
}

module.exports = {
  getServerUrl: getServerUrl,
  saveServerUrl: saveServerUrl,
  // Backward-compatible aliases
  getApiKey: getServerUrl,
  saveApiKey: saveServerUrl,
  getSettings: getSettings,
  saveSettings: saveSettings,
  getWorkflows: getWorkflows,
  saveWorkflows: saveWorkflows,
  addWorkflow: addWorkflow,
  updateWorkflow: updateWorkflow,
  deleteWorkflow: deleteWorkflow,
  getPromptTemplates: getPromptTemplates,
  savePromptTemplates: savePromptTemplates,
  addPromptTemplate: addPromptTemplate,
  deletePromptTemplate: deletePromptTemplate,
  buildPromptTemplatesBundle: buildPromptTemplatesBundle,
  parsePromptTemplatesBundle: parsePromptTemplatesBundle,
  migrateLegacyWorkflows: migrateLegacyWorkflows
};
