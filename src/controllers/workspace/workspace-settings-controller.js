function createWorkspaceSettingsController(options = {}) {
  const WORKSPACE_DEFAULT_PASTE_STRATEGY = "normal";
  const dom = options.dom || {};
  const byId = typeof options.byId === "function" ? options.byId : () => null;
  const store = options.store || {};
  const comfyui = options.comfyui || {};
  const normalizeCloudConcurrentJobs =
    typeof options.normalizeCloudConcurrentJobs === "function"
      ? options.normalizeCloudConcurrentJobs
      : (value) => {
          const num = Number(value);
          if (!Number.isFinite(num)) return 2;
          return Math.max(1, Math.min(100, Math.floor(num)));
        };
  const normalizeUploadRetryCount =
    typeof options.normalizeUploadRetryCount === "function"
      ? options.normalizeUploadRetryCount
      : (value) => {
          const num = Number(value);
          if (!Number.isFinite(num)) return 2;
          return Math.max(0, Math.min(5, Math.floor(num)));
        };
  const syncWorkspaceApps =
    typeof options.syncWorkspaceApps === "function" ? options.syncWorkspaceApps : () => {};
  const log = typeof options.log === "function" ? options.log : () => {};
  const consoleError = typeof options.consoleError === "function" ? options.consoleError : console.error;

  function getSettingsSnapshot() {
    if (store && typeof store.getSettings === "function") {
      return store.getSettings() || {};
    }
    return {};
  }

  function getServerUrl() {
    if (store && typeof store.getServerUrl === "function") {
      return store.getServerUrl();
    }
    return "";
  }

  function syncPasteStrategySelect() {
    const settings = getSettingsSnapshot();
    const currentPasteStrategy = String(settings.pasteStrategy || "").trim();
    if (currentPasteStrategy === WORKSPACE_DEFAULT_PASTE_STRATEGY) return;

    const cloudConcurrentJobs = normalizeCloudConcurrentJobs(settings.cloudConcurrentJobs);
    const uploadRetryCount = normalizeUploadRetryCount(settings.uploadRetryCount);

    if (store && typeof store.saveSettings === "function") {
      store.saveSettings({
        pollInterval: settings.pollInterval,
        timeout: settings.timeout,
        uploadRetryCount,
        uploadTargetBytes: settings.uploadTargetBytes,
        uploadHardLimitBytes: settings.uploadHardLimitBytes,
        uploadAutoCompressEnabled: true,
        uploadCompressFormat: settings.uploadCompressFormat,
        pasteStrategy: WORKSPACE_DEFAULT_PASTE_STRATEGY,
        cloudConcurrentJobs
      });
      log("回贴策略已固定为: 普通（居中铺满）", "info");
    }
  }

  async function checkServerStatus() {
    const serverUrl = getServerUrl();
    const statusEl = dom.serverStatusValue || byId("serverStatusValue");
    const summaryEl = dom.serverStatus || byId("serverStatus");
    if (!statusEl) return;

    if (!serverUrl) {
      if (summaryEl && summaryEl.classList && typeof summaryEl.classList.add === "function") {
        summaryEl.classList.add("is-empty");
      }
      statusEl.textContent = "--";
      return;
    }

    const fetchStatus =
      comfyui && typeof comfyui.fetchServerStatus === "function"
        ? comfyui.fetchServerStatus.bind(comfyui)
        : async () => ({});

    try {
      if (summaryEl && summaryEl.classList && typeof summaryEl.classList.remove === "function") {
        summaryEl.classList.remove("is-empty");
      }
      statusEl.textContent = "...";
      const status = await fetchStatus();
      statusEl.textContent = status.connected ? "已连接" : "未连接";
    } catch (error) {
      consoleError("获取服务器状态失败", error);
      statusEl.textContent = "错误";
    }
  }

  function onRefreshWorkspaceClick() {
    syncWorkspaceApps({ forceRerender: true });
    checkServerStatus();
    log("工作流列表已刷新", "info");
  }

  function onSettingsChanged() {
    syncPasteStrategySelect();
    checkServerStatus();
  }

  return {
    syncPasteStrategySelect,
    checkServerStatus,
    onRefreshWorkspaceClick,
    onSettingsChanged
  };
}

module.exports = {
  createWorkspaceSettingsController
};
