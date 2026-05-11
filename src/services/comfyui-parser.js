var COMFYUI_ERROR_CODES = require('./comfyui-error-codes').COMFYUI_ERROR_CODES;

// ----------------------------------------------------------------
// Node class type definitions — maps class_type → recognized inputs
// ----------------------------------------------------------------
var NODE_DEFINITIONS = {
  // --- Text / Prompt nodes ---
  "CLIPTextEncode": {
    category: "text",
    fields: {
      "text": { type: "text", label: "Prompt", required: true }
    }
  },
  "SDXL CLIPTextEncode": {
    category: "text",
    fields: {
      "text_g": { type: "text", label: "Prompt (CLIP G)", required: true },
      "text_l": { type: "text", label: "Prompt (CLIP L)", required: true }
    }
  },
  "CLIPTextEncodeSDXL": {
    alias: "SDXL CLIPTextEncode",
    category: "text",
    fields: {
      "text_g": { type: "text", label: "Prompt (CLIP G)", required: true },
      "text_l": { type: "text", label: "Prompt (CLIP L)", required: true }
    }
  },
  "SDXL_CLIPTextEncode": {
    alias: "SDXL CLIPTextEncode",
    category: "text",
    fields: {
      "text_g": { type: "text", label: "Prompt (CLIP G)", required: true },
      "text_l": { type: "text", label: "Prompt (CLIP L)", required: true }
    }
  },

  // --- Image input nodes ---
  "LoadImage": {
    category: "image",
    fields: {
      "image": { type: "image", label: "Input Image", required: true }
    }
  },

  // --- Model selection nodes ---
  "CheckpointLoaderSimple": {
    category: "model",
    fields: {
      "ckpt_name": { type: "select", label: "Checkpoint", required: true, options: [] }
    }
  },
  "CheckpointLoader": {
    category: "model",
    fields: {
      "ckpt_name": { type: "select", label: "Checkpoint", required: true, options: [] }
    }
  },
  "UNETLoader": {
    category: "model",
    fields: {
      "unet_name": { type: "select", label: "UNet Model", required: true, options: [] }
    }
  },

  // --- KSampler nodes ---
  "KSampler": {
    category: "sampler",
    fields: {
      "seed": { type: "number", label: "Seed", required: true, default: 0 },
      "steps": { type: "number", label: "Steps", required: true, default: 20 },
      "cfg": { type: "number", label: "CFG Scale", required: true, default: 7.0 },
      "sampler_name": { type: "select", label: "Sampler", required: true, default: "euler", options: ["euler", "euler_cfg_pp", "euler_ancestral", "euler_ancestral_cfg_pp", "heun", "heunpp2", "dpm_2", "dpm_2_ancestral", "lms", "dpm_fast", "dpm_adaptive", "dpmpp_2s_ancestral", "dpmpp_2s_ancestral_cfg_pp", "dpmpp_sde", "dpmpp_sde_gpu", "dpmpp_2m", "dpmpp_2m_cfg_pp", "dpmpp_2m_sde", "dpmpp_2m_sde_gpu", "dpmpp_3m_sde", "dpmpp_3m_sde_gpu", "ddpm", "lcm", "ipndm", "ipndm_v", "deis", "ddim", "uni_pc", "uni_pc_bh2"] },
      "scheduler": { type: "select", label: "Scheduler", required: true, default: "normal", options: ["normal", "karras", "exponential", "sgm_uniform", "simple", "ddim_uniform"] },
      "denoise": { type: "number", label: "Denoise", required: false, default: 1.0 }
    }
  },
  "KSamplerAdvanced": {
    category: "sampler",
    fields: {
      "seed": { type: "number", label: "Seed", required: true, default: 0 },
      "steps": { type: "number", label: "Steps", required: true, default: 20 },
      "cfg": { type: "number", label: "CFG Scale", required: true, default: 7.0 },
      "sampler_name": { type: "select", label: "Sampler", required: true, default: "euler", options: ["euler", "euler_cfg_pp", "euler_ancestral", "euler_ancestral_cfg_pp", "heun", "heunpp2", "dpm_2", "dpm_2_ancestral", "lms", "dpm_fast", "dpm_adaptive", "dpmpp_2s_ancestral", "dpmpp_2s_ancestral_cfg_pp", "dpmpp_sde", "dpmpp_sde_gpu", "dpmpp_2m", "dpmpp_2m_cfg_pp", "dpmpp_2m_sde", "dpmpp_2m_sde_gpu", "dpmpp_3m_sde", "dpmpp_3m_sde_gpu", "ddpm", "lcm", "ipndm", "ipndm_v", "deis", "ddim", "uni_pc", "uni_pc_bh2"] },
      "scheduler": { type: "select", label: "Scheduler", required: true, default: "normal", options: ["normal", "karras", "exponential", "sgm_uniform", "simple", "ddim_uniform"] },
      "denoise": { type: "number", label: "Denoise", required: false, default: 1.0 }
    }
  },
  "SDXL_Refiner": {
    category: "sampler",
    fields: {
      "seed": { type: "number", label: "Seed", required: true, default: 0 },
      "steps": { type: "number", label: "Steps", required: true, default: 20 },
      "cfg": { type: "number", label: "CFG Scale", required: true, default: 7.0 },
      "sampler_name": { type: "select", label: "Sampler", required: true, default: "euler", options: ["euler", "euler_cfg_pp", "euler_ancestral", "euler_ancestral_cfg_pp", "heun", "heunpp2", "dpm_2", "dpm_2_ancestral", "lms", "dpm_fast", "dpm_adaptive", "dpmpp_2s_ancestral", "dpmpp_2s_ancestral_cfg_pp", "dpmpp_sde", "dpmpp_sde_gpu", "dpmpp_2m", "dpmpp_2m_cfg_pp", "dpmpp_2m_sde", "dpmpp_2m_sde_gpu", "dpmpp_3m_sde", "dpmpp_3m_sde_gpu", "ddpm", "lcm", "ipndm", "ipndm_v", "deis", "ddim", "uni_pc", "uni_pc_bh2"] },
      "scheduler": { type: "select", label: "Scheduler", required: true, default: "normal", options: ["normal", "karras", "exponential", "sgm_uniform", "simple", "ddim_uniform"] },
      "denoise": { type: "number", label: "Denoise", required: false, default: 1.0 }
    }
  },

  // --- Latent image dimensions ---
  "EmptyLatentImage": {
    category: "latent",
    fields: {
      "width": { type: "number", label: "Width", required: true, default: 512 },
      "height": { type: "number", label: "Height", required: true, default: 512 },
      "batch_size": { type: "number", label: "Batch Size", required: true, default: 1 }
    }
  },

  // --- Lora loader ---
  "LoraLoader": {
    category: "lora",
    fields: {
      "lora_name": { type: "select", label: "LoRA", required: true, options: [] },
      "strength_model": { type: "number", label: "LoRA Model Strength", required: false, default: 1.0 },
      "strength_clip": { type: "number", label: "LoRA CLIP Strength", required: false, default: 1.0 }
    }
  },
  "LoraLoaderModelOnly": {
    category: "lora",
    fields: {
      "lora_name": { type: "select", label: "LoRA", required: true, options: [] },
      "strength_model": { type: "number", label: "LoRA Strength", required: false, default: 1.0 }
    }
  },

  // --- ControlNet ---
  "ControlNetLoader": {
    category: "controlnet",
    fields: {
      "control_net_name": { type: "select", label: "ControlNet", required: true, options: [] }
    }
  },
  "DiffControlNetLoader": {
    category: "controlnet",
    fields: {
      "control_net_name": { type: "select", label: "ControlNet", required: true, options: [] }
    }
  },

  // --- Save / output nodes ---
  "SaveImage": {
    category: "output",
    fields: {
      "filename_prefix": { type: "text", label: "Filename Prefix", required: false, default: "ComfyUI" }
    }
  }
};

// Nodes that take a loaded image (for img2img / inpainting)
var IMAGE_LOADING_NODES = {
  "LoadImage": true,
  "LoadImageMask": true
};

// ----------------------------------------------------------------
// Helpers
// ----------------------------------------------------------------
function makeLabel(classType, fieldName, fieldDef) {
  if (fieldDef && fieldDef.label) return fieldDef.label;
  var label = classType + " - " + fieldName;
  label = label.replace(/_/g, " ");
  label = label.replace(/([a-z])([A-Z])/g, "$1 $2");
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function makeKey(nodeId, fieldName) {
  return "node_" + nodeId + "_" + fieldName;
}

// ----------------------------------------------------------------
// Main parse function
// ----------------------------------------------------------------

/**
 * Parse a ComfyUI workflow JSON and extract configurable input fields.
 *
 * @param {object} workflowJson - Raw workflow JSON: { node_id: { class_type, inputs: {...} } }
 * @param {object} [options]
 * @param {string} [options.name] - Optional workflow name override
 * @param {string} [options.description] - Optional workflow description override
 * @returns {{ name: string, description: string, inputs: Array<object>, nodeMap: object }}
 */
function parseWorkflowInputs(workflowJson, options) {
  if (!workflowJson || typeof workflowJson !== "object" || Array.isArray(workflowJson)) {
    var err = new Error("Invalid workflow JSON: expected a non-null object");
    err.code = COMFYUI_ERROR_CODES.WORKFLOW_PARSE_FAILED;
    throw err;
  }

  options = options || {};
  var inputs = [];
  var nodeMap = {}; // maps input key → { nodeId, fieldName, classType }

  var nodeIds = Object.keys(workflowJson);

  for (var i = 0; i < nodeIds.length; i++) {
    var nodeId = nodeIds[i];
    var node = workflowJson[nodeId];

    if (!node || typeof node !== "object") continue;
    if (!node.class_type || typeof node.class_type !== "string") continue;

    var classType = node.class_type;
    var nodeDef = NODE_DEFINITIONS[classType];
    if (!nodeDef) continue;

    var rawInputs = node.inputs;
    if (!rawInputs || typeof rawInputs !== "object") continue;

    var fieldKeys = Object.keys(nodeDef.fields);

    for (var f = 0; f < fieldKeys.length; f++) {
      var fieldName = fieldKeys[f];
      var fieldDef = nodeDef.fields[fieldName];

      var key = makeKey(nodeId, fieldName);
      var label = makeLabel(classType, fieldName, fieldDef);
      var defaultValue = fieldDef.default;

      // Use the actual value from the workflow JSON as default if available
      var actualValue = rawInputs[fieldName];
      if (actualValue !== undefined && actualValue !== null && typeof actualValue !== "object" && !Array.isArray(actualValue)) {
        defaultValue = actualValue;
      }

      var inputEntry = {
        key: key,
        name: classType + "." + fieldName,
        label: label,
        type: fieldDef.type,
        required: fieldDef.required === true,
        default: defaultValue
      };

      if (fieldDef.type === "select" && fieldDef.options && fieldDef.options.length > 0) {
        inputEntry.options = fieldDef.options.slice();
      }

      // For image type, store the nodeId so runWorkflow can inject the uploaded filename
      if (fieldDef.type === "image") {
        inputEntry.nodeId = nodeId;
        inputEntry.fieldName = fieldName;
        inputEntry.imageUploadEndpoint = "image";
      }

      // For model/controlnet/lora select with no options, mark as text input
      // so the user can type a model name directly
      if (fieldDef.type === "select" && (!inputEntry.options || inputEntry.options.length === 0)) {
        inputEntry.type = "text";
        delete inputEntry.options;
      }

      inputs.push(inputEntry);
      nodeMap[key] = {
        nodeId: nodeId,
        fieldName: fieldName,
        classType: classType
      };
    }
  }

  // Extract workflow name from node titles or use fallback
  var workflowName = options.name || "ComfyUI Workflow";
  var workflowDesc = options.description || "";

  // Try to extract a name from the workflow - look for nodes with _meta.title
  if (!options.name) {
    var titleCandidates = [];
    for (var j = 0; j < nodeIds.length; j++) {
      var n = workflowJson[nodeIds[j]];
      if (n && n._meta && n._meta.title) {
        titleCandidates.push(n._meta.title);
      }
      if (n && n.title) {
        titleCandidates.push(n.title);
      }
    }
    if (titleCandidates.length > 0) {
      workflowName = titleCandidates.join(", ");
    }
  }

  return {
    name: workflowName,
    description: workflowDesc,
    inputs: inputs,
    nodeMap: nodeMap
  };
}

/**
 * Get the node ID of the first LoadImage node in the workflow.
 * Useful for automatically detecting which node receives uploaded images.
 */
function findLoadImageNodeId(workflowJson) {
  if (!workflowJson || typeof workflowJson !== "object") return null;
  var nodeIds = Object.keys(workflowJson);
  for (var i = 0; i < nodeIds.length; i++) {
    var node = workflowJson[nodeIds[i]];
    if (node && node.class_type && IMAGE_LOADING_NODES[node.class_type]) {
      return nodeIds[i];
    }
  }
  return null;
}

module.exports = {
  parseWorkflowInputs: parseWorkflowInputs,
  findLoadImageNodeId: findLoadImageNodeId,
  NODE_DEFINITIONS: NODE_DEFINITIONS
};
