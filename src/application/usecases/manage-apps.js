const { normalizeAppId } = require("../../utils");

function requireStoreMethod(store, methodName) {
  if (!store || typeof store !== "object" || typeof store[methodName] !== "function") {
    throw new Error(`manageAppsUsecase requires store.${methodName}`);
  }
}

function toSavedParsedAppData(app) {
  const source = app && typeof app === "object" ? app : {};
  return {
    appId: source.appId || "",
    name: source.name || "",
    description: source.description || "",
    inputs: Array.isArray(source.inputs) ? source.inputs : []
  };
}

function listSavedAppsUsecase(options = {}) {
  const store = options.store;
  requireStoreMethod(store, "getWorkflows");
  const list = store.getWorkflows();
  return Array.isArray(list) ? list.filter((item) => item && typeof item === "object") : [];
}

function findSavedAppByIdUsecase(options = {}) {
  const id = String(options.id || "").trim();
  if (!id) return null;
  const apps = listSavedAppsUsecase(options);
  return apps.find((item) => String(item.id || "") === id) || null;
}

function saveParsedAppUsecase(options = {}) {
  const store = options.store;
  const parsedAppData = options.parsedAppData;
  requireStoreMethod(store, "getWorkflows");
  requireStoreMethod(store, "updateWorkflow");
  requireStoreMethod(store, "addWorkflow");

  if (!parsedAppData || typeof parsedAppData !== "object") {
    throw new Error("saveParsedAppUsecase requires parsedAppData");
  }

  const normalizedTargetAppId = normalizeAppId(parsedAppData.appId);
  if (!normalizedTargetAppId) {
    throw new Error("saveParsedAppUsecase requires valid parsedAppData.appId");
  }

  const existing = store.getWorkflows().find((item) => normalizeAppId(item && item.appId) === normalizedTargetAppId);
  let targetAppRecordId = "";
  if (existing && existing.id) {
    store.updateWorkflow(existing.id, parsedAppData);
    targetAppRecordId = String(existing.id);
  } else {
    targetAppRecordId = String(store.addWorkflow(parsedAppData) || "");
  }

  return {
    reason: existing ? "updated" : "saved",
    targetAppId: targetAppRecordId,
    targetWorkflowId: normalizedTargetAppId
  };
}

function loadEditableAppUsecase(options = {}) {
  const app = options.app;
  if (!app || typeof app !== "object") {
    return {
      found: false,
      appId: "",
      appName: "",
      currentEditingAppId: "",
      parsedAppData: null
    };
  }

  return {
    found: true,
    appId: String(app.appId || ""),
    appName: String(app.name || ""),
    currentEditingAppId: String(app.id || ""),
    parsedAppData: toSavedParsedAppData(app)
  };
}

function deleteAppUsecase(options = {}) {
  const store = options.store;
  requireStoreMethod(store, "deleteWorkflow");
  const id = String(options.id || "").trim();
  if (!id) {
    return {
      deleted: false,
      id: ""
    };
  }
  return {
    deleted: !!store.deleteWorkflow(id),
    id
  };
}

module.exports = {
  toSavedParsedAppData,
  listSavedAppsUsecase,
  findSavedAppByIdUsecase,
  saveParsedAppUsecase,
  loadEditableAppUsecase,
  deleteAppUsecase
};
