function createSettingsParseController(options = {}) {
  const state = options.state || {};
  const dom = options.dom || {};
  const getStore =
    typeof options.getStore === "function" ? options.getStore : () => options.store || null;
  const normalizeAppId =
    typeof options.normalizeAppId === "function"
      ? options.normalizeAppId
      : (value) => String(value || "").trim();
  const getSavedApiKeyUsecase =
    typeof options.getSavedApiKeyUsecase === "function" ? options.getSavedApiKeyUsecase : () => "";
  const parseWorkflowUsecase =
    typeof options.parseWorkflowUsecase === "function"
      ? options.parseWorkflowUsecase
      : async () => null;
  const saveParsedAppUsecase =
    typeof options.saveParsedAppUsecase === "function" ? options.saveParsedAppUsecase : () => ({});
  const buildParseSuccessViewModel =
    typeof options.buildParseSuccessViewModel === "function"
      ? options.buildParseSuccessViewModel
      : (value) => value;
  const buildParseFailureViewModel =
    typeof options.buildParseFailureViewModel === "function"
      ? options.buildParseFailureViewModel
      : (value) => value;
  const buildParseFailureDiagnostics =
    typeof options.buildParseFailureDiagnostics === "function" ? options.buildParseFailureDiagnostics : () => [];
  const renderParseSuccessHtml =
    typeof options.renderParseSuccessHtml === "function" ? options.renderParseSuccessHtml : () => "";
  const renderParseFailureHtml =
    typeof options.renderParseFailureHtml === "function" ? options.renderParseFailureHtml : () => "";
  const appendEnvDoctorOutput =
    typeof options.appendEnvDoctorOutput === "function" ? options.appendEnvDoctorOutput : () => {};
  const byId = typeof options.byId === "function" ? options.byId : () => null;
  const emitAppsChanged =
    typeof options.emitAppsChanged === "function" ? options.emitAppsChanged : () => {};
  const renderSavedAppsList =
    typeof options.renderSavedAppsList === "function" ? options.renderSavedAppsList : () => {};
  const reportError =
    typeof options.reportError === "function"
      ? options.reportError
      : (error) => {
          if (typeof console !== "undefined" && console && typeof console.error === "function") {
            console.error(error);
          }
        };
  const log = typeof options.log === "function" ? options.log : () => {};
  const escapeHtml = typeof options.escapeHtml === "function" ? options.escapeHtml : (value) => String(value || "");
  const alertFn =
    typeof options.alert === "function"
      ? options.alert
      : typeof alert === "function"
      ? alert
      : () => {};
  const messages = Object.assign(
    {
      invalidAppId: "请粘贴工作流 JSON 或输入有效的工作流来源",
      apiKeyMissing: "请先保存 API Key",
      parseBusyText: "解析中...",
      parseActionText: "解析",
      saveAppSuccess: "工作流已保存"
    },
    options.messages && typeof options.messages === "object" ? options.messages : {}
  );

  function resolveStore() {
    return getStore();
  }

  function renderParseResult(data) {
    const viewModel = buildParseSuccessViewModel(data);
    if (dom.parseResultContainer) {
      dom.parseResultContainer.innerHTML = renderParseSuccessHtml(viewModel, {
        escapeHtml
      });
    }

    const saveBtn = byId("btnSaveParsedApp");
    if (saveBtn && typeof saveBtn.addEventListener === "function") {
      saveBtn.addEventListener("click", saveParsedApp);
    }
  }

  function clearAppEditorUI() {
    if (dom.appIdInput) dom.appIdInput.value = "";
    if (dom.appNameInput) dom.appNameInput.value = "";
    if (dom.parseResultContainer) dom.parseResultContainer.innerHTML = "";
    state.parsedAppData = null;
    state.currentEditingAppId = null;
  }

  function saveParsedApp() {
    if (!state.parsedAppData) return;
    const payload = saveParsedAppUsecase({
      store: resolveStore(),
      parsedAppData: state.parsedAppData
    });
    emitAppsChanged(payload);
    alertFn(messages.saveAppSuccess);
    clearAppEditorUI();
    renderSavedAppsList();
  }

  function showParseFailure(errorOrMessage) {
    const viewModel = buildParseFailureViewModel(errorOrMessage);
    if (dom.parseResultContainer) {
      dom.parseResultContainer.innerHTML = renderParseFailureHtml(viewModel, {
        escapeHtml
      });
    }
  }

  async function parseApp() {
    const store = resolveStore();
    const apiKey = getSavedApiKeyUsecase({
      store
    });
    const workflowSource = normalizeAppId(dom.appIdInput ? dom.appIdInput.value : "");

    if (!workflowSource) {
      alertFn(messages.invalidAppId);
      return;
    }
    if (!apiKey) {
      alertFn(messages.apiKeyMissing);
      return;
    }
    if (dom.btnParseApp) {
      dom.btnParseApp.disabled = true;
      dom.btnParseApp.textContent = messages.parseBusyText;
    }

    try {
      if (dom.appIdInput) dom.appIdInput.value = workflowSource;
      state.parsedAppData = await parseWorkflowUsecase({
        comfyui: store,
        workflowSource,
        apiKey,
        preferredName: dom.appNameInput ? String(dom.appNameInput.value || "").trim() : "",
        log
      });
      renderParseResult(state.parsedAppData);
    } catch (error) {
      reportError(error);
      showParseFailure(error);
      const diagnosticLines = buildParseFailureDiagnostics(error);
      diagnosticLines.forEach((line) => appendEnvDoctorOutput(dom.envDoctorOutput, line));
    } finally {
      if (dom.btnParseApp) {
        dom.btnParseApp.disabled = false;
        dom.btnParseApp.textContent = messages.parseActionText;
      }
    }
  }

  return {
    parseApp,
    renderParseResult,
    saveParsedApp,
    showParseFailure,
    clearAppEditorUI
  };
}

module.exports = {
  createSettingsParseController
};
