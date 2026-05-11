function createAppPickerController(options = {}) {
  const state = options.state || {};
  const dom = options.dom || {};
  const store = options.store || null;
  const byId = typeof options.byId === "function" ? options.byId : () => null;
  const decodeDataId =
    typeof options.decodeDataId === "function" ? options.decodeDataId : (value) => String(value || "");
  const escapeHtml = typeof options.escapeHtml === "function" ? options.escapeHtml : (value) => String(value || "");
  const encodeDataId =
    typeof options.encodeDataId === "function" ? options.encodeDataId : (value) => String(value || "");
  const renderAppPickerListHtml =
    typeof options.renderAppPickerListHtml === "function" ? options.renderAppPickerListHtml : () => "";
  const buildAppPickerViewModel =
    typeof options.buildAppPickerViewModel === "function"
      ? options.buildAppPickerViewModel
      : () => ({ totalCount: 0, visibleCount: 0, empty: true, emptyState: null, items: [] });
  const renderDynamicInputs =
    typeof options.renderDynamicInputs === "function" ? options.renderDynamicInputs : () => {};
  const updateCurrentAppMeta =
    typeof options.updateCurrentAppMeta === "function" ? options.updateCurrentAppMeta : () => {};
  const updateRunButtonUI =
    typeof options.updateRunButtonUI === "function" ? options.updateRunButtonUI : () => {};
  const refreshModalOpenState =
    typeof options.refreshModalOpenState === "function" ? options.refreshModalOpenState : () => {};
  const alertFn =
    typeof options.alert === "function"
      ? options.alert
      : typeof alert === "function"
      ? alert
      : () => {};

  function getApps() {
    if (!store || typeof store.getWorkflows !== "function") return [];
    const apps = store.getWorkflows();
    return (Array.isArray(apps) ? apps : []).filter((app) => app && typeof app === "object");
  }

  function renderList() {
    if (!dom.workflowPickerList) return;

    const viewModel = buildAppPickerViewModel({
      apps: getApps(),
      keyword: state.appPickerKeyword,
      currentAppId: state.currentApp && state.currentApp.id
    });

    if (dom.workflowPickerStats) {
      const nextStatsText = `${viewModel.visibleCount} / ${viewModel.totalCount}`;
      if (dom.workflowPickerStats.textContent !== nextStatsText) {
        dom.workflowPickerStats.textContent = nextStatsText;
      }
    }

    const nextHtml = renderAppPickerListHtml(viewModel, {
      escapeHtml,
      encodeDataId
    });
    if (dom.workflowPickerList.__pixelRunnerLastHtml !== nextHtml) {
      dom.workflowPickerList.innerHTML = nextHtml;
      dom.workflowPickerList.__pixelRunnerLastHtml = nextHtml;
    }
  }

  function close() {
    if (dom.workflowPickerModal && dom.workflowPickerModal.classList) {
      dom.workflowPickerModal.classList.remove("active");
    }
    refreshModalOpenState();
  }

  function open() {
    state.appPickerKeyword = "";
    if (dom.workflowPickerSearchInput) dom.workflowPickerSearchInput.value = "";
    renderList();
    if (dom.workflowPickerModal && dom.workflowPickerModal.classList) {
      dom.workflowPickerModal.classList.add("active");
    }
    refreshModalOpenState();
  }

  function select(id, options = {}) {
    const quiet = !!options.quiet;
    const closeModal = options.closeModal !== false;
    try {
      const app = getApps().find((item) => String(item.id) === String(id));
      if (!app) {
        if (!quiet) alertFn("工作流不存在，请刷新后重试");
        return false;
      }
      renderDynamicInputs(app);
      if (closeModal) close();
      return true;
    } catch (error) {
      console.error(error);
      if (!quiet) {
        const message = error && error.message ? error.message : String(error || "unknown error");
        alertFn(`加载工作流失败: ${message}`);
      }
      return false;
    }
  }

  function sync(options = {}) {
    const forceRerender = !!options.forceRerender;
    const apps = getApps();

    if (apps.length === 0) {
      if (state.currentApp || forceRerender) {
        renderDynamicInputs(null);
      } else {
        updateCurrentAppMeta();
        updateRunButtonUI();
      }
      renderList();
      return;
    }

    const currentId = state.currentApp && state.currentApp.id;
    if (!currentId) {
      select(apps[0].id, { quiet: true, closeModal: false });
      renderList();
      return;
    }

    const matched = apps.find((item) => item.id === currentId);
    if (!matched) {
      select(apps[0].id, { quiet: true, closeModal: false });
      renderList();
      return;
    }

    state.currentApp = matched;
    if (forceRerender) {
      renderDynamicInputs(matched);
    } else {
      updateCurrentAppMeta();
      updateRunButtonUI();
    }
    renderList();
  }

  function handleListClick(event) {
    const target = event && event.target;
    if (!target || typeof target.closest !== "function") return;

    const gotoSettingsBtn = target.closest("button[data-action='goto-settings']");
    if (gotoSettingsBtn) {
      close();
      const tabSettings = byId("tabSettings");
      if (tabSettings && typeof tabSettings.click === "function") tabSettings.click();
      return;
    }

    const item = target.closest(".app-picker-item[data-id]");
    if (!item || !dom.workflowPickerList || typeof dom.workflowPickerList.contains !== "function" || !dom.workflowPickerList.contains(item)) {
      return;
    }

    const id = decodeDataId((item.dataset && item.dataset.id) || "");
    if (!id) return;
    select(id);
  }

  function onSearchInput() {
    const keywordValue = dom.workflowPickerSearchInput ? dom.workflowPickerSearchInput.value : "";
    state.appPickerKeyword = String(keywordValue || "");
    renderList();
  }

  function onModalClick(event) {
    if (event && event.target === dom.workflowPickerModal) close();
  }

  return {
    open,
    close,
    sync,
    select,
    renderList,
    handleListClick,
    onSearchInput,
    onModalClick
  };
}

module.exports = {
  createAppPickerController
};
