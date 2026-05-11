var store = require("../../services/store");
var comfyui = require("../../services/comfyui");
var photoshop = require("../../services/ps.js");

function createWorkspaceGateway(options) {
  if (options === undefined) options = {};
  return {
    store: options.store || store,
    comfyui: options.comfyui || comfyui,
    photoshop: options.photoshop || photoshop
  };
}

module.exports = {
  createWorkspaceGateway: createWorkspaceGateway
};
