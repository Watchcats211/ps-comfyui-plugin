var store = require("../../services/store");
var comfyui = require("../../services/comfyui");

function createSettingsGateway(options) {
  if (options === undefined) options = {};
  var storage = options.storage !== undefined ? options.storage : (typeof localStorage !== "undefined" ? localStorage : null);
  return {
    getServerUrl: function() { return store.getServerUrl(); },
    saveServerUrl: function(url) { store.saveServerUrl(url); },
    getSettings: function() { return store.getSettings(); },
    saveSettings: function(s) { store.saveSettings(s); },
    getWorkflows: function() { return store.getWorkflows(); },
    saveWorkflows: function(w) { store.saveWorkflows(w); },
    addWorkflow: function(d) { return store.addWorkflow(d); },
    updateWorkflow: function(id, d) { return store.updateWorkflow(id, d); },
    deleteWorkflow: function(id) { return store.deleteWorkflow(id); },
    getPromptTemplates: function() { return store.getPromptTemplates(); },
    savePromptTemplates: function(t) { store.savePromptTemplates(t); },
    addPromptTemplate: function(t) { store.addPromptTemplate(t); },
    deletePromptTemplate: function(id) { return store.deletePromptTemplate(id); },
    buildPromptTemplatesBundle: function() { return store.buildPromptTemplatesBundle(); },
    parsePromptTemplatesBundle: function(p) { return store.parsePromptTemplatesBundle(p); },
    migrateLegacyWorkflows: function(log) { store.migrateLegacyWorkflows(log); },
    fetchServerStatus: function() { return comfyui.fetchServerStatus(); },
    loadWorkflow: function(workflowSource, opts) { return comfyui.loadWorkflow(workflowSource, opts); },
    getStorage: function() { return storage; }
  };
}

module.exports = {
  createSettingsGateway: createSettingsGateway
};
