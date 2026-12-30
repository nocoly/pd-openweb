// 场景：把各入口原先散落在 runtime 里的开关组合收敛为具名预设。
// 入口只声明 scene 与本次实例参数（会话 id、组织、回调等）；能力由场景的 capabilities 声明，
// 解析时换算为内部开关。预设为函数：含文案的配置在使用时才生成，避免模块顶层固化翻译。
import { HELP_AGENT_NAME } from '../agentService';
import { ANON_AGENT } from '../anonymous';

// 能力 → 内部开关：未列出的能力名直接报错，保证「任何开关都归属某项能力」；未声明的能力保持组件默认值
const CAPABILITY_FLAGS = {
  // 附件上传
  attachment: on => ({ enableAttachment: on }),
  // 附件按钮下的「选择应用」
  attachmentAppPicker: on => ({ enableAttachmentAppPicker: on }),
  // @应用
  mention: on => ({ enableMention: on }),
  // 分享会话 / 消息
  share: on => ({ enableShare: on }),
  // 帮助场景的转人工
  humanSupport: on => ({ enableHumanSupport: on }),
  // 语音输入（不受账号能力限制强制开启）
  voice: on => ({ forceEnableVoice: on }),
  // 打开时恢复上次会话
  restoreLastSession: on => ({ disableSessionRestore: !on }),
  // 帮助会话记忆（下次打开续上同一帮助会话）
  rememberSession: on => ({ rememberHelpSession: on }),
  // 方案 / 搭建面板（AppBuilder）
  appBuilder: on => ({ disableAppBuilder: !on }),
  // 面板关闭 / 收起后会话转后台继续运行（页面不重新加载就不终止）；未开启的场景关闭即终止
  backgroundRun: on => ({ backgroundRunOnClose: on }),
};

function capabilitiesToFlags(capabilities = {}) {
  return Object.keys(capabilities).reduce((flags, name) => {
    const toFlags = CAPABILITY_FLAGS[name];

    if (!toFlags) throw new Error(`未登记的 Mingo 场景能力：${name}`);
    return { ...flags, ...toFlags(!!capabilities[name]) };
  }, {});
}

// 场景预设：身份路由（agentName、helpMode、anonymous）、布局与文案、能力（capabilities）、
// 个别场景的数据加载策略，以及挂载位（scopeKey，同一挂载位重新打开 / 重挂接上同一会话）
const SCENE_PRESETS = {
  // 应用内 Mingo 抽屉（搭建应用 / 通用对话）：主动关闭后可后台运行
  drawer: () => ({
    scopeKey: 'drawer',
    autoFocus: true,
    capabilities: { backgroundRun: true },
  }),
  // 应用内帮助中心（智能客服）：钉住 help-agent，单会话；与抽屉一样关闭后可后台运行，重新打开接上同一会话
  help: () => ({
    scopeKey: 'help',
    agentName: HELP_AGENT_NAME,
    helpMode: true,
    autoFocus: true,
    capabilities: { mention: false, restoreLastSession: false, backgroundRun: true },
  }),
  // /mingo 落地页：三栏布局，会话由 URL 管理
  landing: () => ({
    autoFocus: true,
    contentTopInset: true,
    landingLayout: true,
    capabilities: { restoreLastSession: false },
  }),
  // 对外嵌入的匿名帮助页：不提供转人工
  embedHelp: () => ({
    agentName: HELP_AGENT_NAME,
    helpMode: true,
    anonymous: true,
    autoFocus: true,
    promptPlaceholder: _l('有什么可以帮助您'),
    capabilities: { humanSupport: false, mention: false, restoreLastSession: false },
  }),
  // 官网免登录生成 plan（PC / H5）
  anonPlan: () => ({
    anonymous: true,
    agentName: ANON_AGENT,
    disableArtifactMetaFetch: true,
    deferCommittedAppMetaUntilFilesLoaded: true,
    capabilities: { voice: true },
  }),
  // 移动端 Mingo 通用对话
  mobile: () => ({
    promptPlaceholder: _l('提问或描述应用需求'),
    capabilities: { attachmentAppPicker: true },
  }),
  // 移动端创建应用
  mobileBuild: () => ({
    promptPlaceholder: _l('提问或描述应用需求'),
    capabilities: { mention: false },
  }),
  // 移动端嵌入帮助：每次都是新会话，不提供附件与分享
  mobileHelp: () => ({
    agentName: HELP_AGENT_NAME,
    helpMode: true,
    promptPlaceholder: _l('有什么可以帮助您'),
    capabilities: {
      mention: false,
      attachment: false,
      share: false,
      rememberSession: false,
      restoreLastSession: false,
    },
  }),
  // 宿主内嵌（业务页面通过 host 挂载）：不恢复上次会话、不挂搭建面板
  embedded: () => ({
    capabilities: { restoreLastSession: false, appBuilder: false },
  }),
};

// 宿主可登记自定义场景：{ id, preset: () => ({ ...配置, capabilities }) }；同名覆盖
const customScenes = new Map();

export function defineScene({ id, preset } = {}) {
  if (!id || typeof preset !== 'function') throw new Error('defineScene 需要 id 与 preset 函数');
  customScenes.set(id, preset);
  return id;
}

export function hasScene(id) {
  return !!id && (customScenes.has(id) || Object.prototype.hasOwnProperty.call(SCENE_PRESETS, id));
}

// 解析场景：预设 + 本次实例参数（实例参数与实例声明的能力优先，便于个别入口覆盖）。
// 所有入口都须声明场景；未登记的场景直接报错，避免静默落到错误的能力组合。
export function resolveScene(scene, runtime = {}) {
  const preset = customScenes.get(scene) || SCENE_PRESETS[scene];

  if (!preset) throw new Error(`未登记的 Mingo 场景：${scene}`);
  const { capabilities: sceneCapabilities, ...sceneConfig } = preset();
  const { capabilities: instanceCapabilities, ...instance } = runtime || {};

  return { ...sceneConfig, ...capabilitiesToFlags({ ...sceneCapabilities, ...instanceCapabilities }), ...instance };
}
