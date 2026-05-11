var STORAGE_KEYS = {
  SERVER_URL: "comfyui_server_url",
  WORKFLOWS: "comfyui_workflows",
  LEGACY_WORKFLOWS: ["comfyui_workflows_v1", "cf_workflows", "comfy_workflows"],
  PROMPT_TEMPLATES: "comfyui_prompt_templates",
  SETTINGS: "comfyui_settings",
  LEGACY_TEMPLATES: "comfyui_old_templates"
};

var DEFAULT_SERVER_URL = "http://127.0.0.1:8188";

var COMFYUI_API = {
  BASE_URL: DEFAULT_SERVER_URL,
  ENDPOINTS: {
    PROMPT: "/prompt",
    QUEUE: "/queue",
    HISTORY: "/history",
    UPLOAD_IMAGE: "/upload/image",
    VIEW: "/view",
    SYSTEM_STATS: "/system_stats",
    INTERRUPT: "/interrupt",
    OBJECT_INFO: "/object_info",
    FREE: "/free"
  }
};

var DEFAULT_SETTINGS = {
  pollInterval: 2,
  timeout: 180,
  uploadRetryCount: 2,
  uploadTargetBytes: 9_000_000,
  uploadHardLimitBytes: 10_000_000,
  uploadAutoCompressEnabled: true,
  uploadCompressFormat: "jpeg",
  pasteStrategy: "normal",
  cloudConcurrentJobs: 2
};

var DEFAULT_PROMPT_TEMPLATES = [
  {
    id: "high_quality",
    title: "高质量",
    content: "masterpiece, best quality, detailed, vibrant"
  },
  {
    id: "realistic",
    title: "写实摄影",
    content: "photorealistic, professional photography, sharp focus, 8k"
  },
  {
    id: "negative",
    title: "负面提示词",
    content: "nsfw, lowres, bad anatomy, bad hands, text, error, extra fingers, fewer digits, cropped, worst quality, low quality"
  }
];

module.exports = {
  STORAGE_KEYS: STORAGE_KEYS,
  COMFYUI_API: COMFYUI_API,
  DEFAULT_SERVER_URL: DEFAULT_SERVER_URL,
  DEFAULT_SETTINGS: DEFAULT_SETTINGS,
  DEFAULT_PROMPT_TEMPLATES: DEFAULT_PROMPT_TEMPLATES
};
