// 内置交互卡片的类型元信息（纯数据，不含渲染组件）：服务层判定与渲染层共用，由 protocol.js 在初始化时登记。
// 渲染组件另在 blocks/builtins.jsx 登记——服务层（agentService、runtime）不能为了查类型而加载 React 组件，
// 所以内置卡片的「类型」与「组件」分两处；宿主新类型经 host 的 registerMingoBlock 一次登记两者。
// 以函数返回：与 protocol.js 互相引用，常量须在 protocol 初始化完成后再读取。
import {
  ASK_REPLY_SUFFIX,
  ASK_SUFFIX,
  BLOCK_REPLY_SUFFIX,
  CARD_ASK_REPLY_TYPE,
  CARD_ASK_TYPE,
  CARD_CONFIRM_REPLY_TYPE,
  CARD_CONFIRM_TYPE,
  CREATION_RECOMMENDATION_SUFFIX,
  DELIVERY_SUFFIX,
  EMBED_CARD_PREFIX,
  MODIFY_PLAN_SUFFIX,
  TRIGGER_BUILD_SUMMARY_SUFFIX,
} from './protocol';

// ask_reply 全部跳过：用户对所有提问都点了「跳过」，回传无信息量。
// 按设计稿「全部跳过时直接发送，界面中不显示」——照常发给 AI，但该 ask_reply 整段不渲染。
function isAskReplyAllSkipped(data) {
  const answers = data && Array.isArray(data.answers) ? data.answers : [];

  return answers.length > 0 && answers.every(a => a && a.skipped);
}

export function getBuiltinBlockTypes() {
  return [
    // ① 代码块
    { type: 'build_app' },
    { type: MODIFY_PLAN_SUFFIX, side: 'user' },
    // 系统触发语：历史渲染时整段跳过（消息 parts 为空 → 整条不显示在列表里）
    { type: TRIGGER_BUILD_SUMMARY_SUFFIX, side: 'user', silent: true },
    {
      type: CREATION_RECOMMENDATION_SUFFIX,
      side: 'user',
      silent: true,
      validate: data => typeof data.instruction === 'string' && !!data.instruction.trim(),
    },
    { type: 'chart', progressive: true },
    // 交付卡片：items 为对象 / 文件清单（服务端生成，非模型输出），只展示与跳转，不回传
    { type: DELIVERY_SUFFIX, validate: data => Array.isArray(data.items) },
    // 提问卡固定在输入区；作答打包成 ask_reply 作为用户消息续上提问的 agent（不重路由）；可「停止」
    {
      type: ASK_SUFFIX,
      placement: 'docked',
      interactive: true,
      stoppable: true,
      respond: (controller, block, answers) =>
        controller.submitAskReply({ answers, sourceMessageId: block.anchor.messageId }),
    },
    { type: ASK_REPLY_SUFFIX, side: 'user', silent: isAskReplyAllSkipped, turnReply: true },
    { type: BLOCK_REPLY_SUFFIX, side: 'user' },
    // 新协议提问卡（```mingo_embed_card_ask）：同样固定在输入区，「取消」只收起卡片不终止（此时本轮已结束），
    // 作答以 ```mingo_embed_card_ask_reply 回传
    {
      type: CARD_ASK_TYPE,
      language: `${EMBED_CARD_PREFIX}ask`,
      placement: 'docked',
      interactive: true,
      cancelable: true,
      respond: (controller, block, answers) =>
        controller.submitAskReply({ answers, replyType: CARD_ASK_REPLY_TYPE, sourceMessageId: block.anchor.messageId }),
    },
    {
      type: CARD_ASK_REPLY_TYPE,
      turnReply: true,
      language: `${EMBED_CARD_PREFIX}ask_reply`,
      side: 'user',
      silent: isAskReplyAllSkipped,
    },
    // 确认卡（```mingo_embed_card_confirm）：与提问卡一样固定在输入区；「同意执行」回传确认，
    // 「调整方案」收起卡片（同「取消」，不发请求）并在输入框恢复后聚焦，由用户自行输入调整意见
    {
      type: CARD_CONFIRM_TYPE,
      language: `${EMBED_CARD_PREFIX}confirm`,
      placement: 'docked',
      interactive: true,
      cancelable: true,
      respond: (controller, block, action) => {
        if (action === 'agree' || action?.action === 'agree') return controller.submitConfirmReply(block, action);
        controller.stopBlock(block.id);
        // 输入框随卡片收起才重新挂载，等本次渲染提交后再聚焦
        setTimeout(() => controller.focusInput(), 0);
      },
    },
    // 确认回传围栏不直接渲染，已同意的纯回执由用户消息解析补充本地化文案。
    {
      type: CARD_CONFIRM_REPLY_TYPE,
      language: `${EMBED_CARD_PREFIX}confirm_reply`,
      side: 'user',
      silent: true,
      turnReply: true,
    },
    // ② 后端事件产出的卡片
    { type: 'build-progress', source: 'event' },
    { type: 'plan-card', source: 'event' },
    // 确认卡：选择经请求里的 confirmation 续传（与后端约定的字段，不变）
    {
      type: 'plan-drift',
      source: 'event',
      interactive: true,
      respond: (controller, block, action) => controller.confirmPlanDrift(block.anchor.messageId, action),
    },
    {
      type: 'rebuild-confirm',
      source: 'event',
      interactive: true,
      respond: (controller, block, action) => controller.confirmRebuild(block.anchor.messageId, action),
    },
    // 消息内错误卡：「重试」按原提问重发该条回复
    {
      type: 'error',
      source: 'event',
      interactive: true,
      respond: (controller, block) => controller.retryAssistant(block.anchor.messageId, block.data.retryPrompt),
    },
    // 输入区上方的拦截卡（会话级）：'retry' 重试 / 'close' 关闭
    {
      type: 'intercept-error',
      source: 'event',
      interactive: true,
      respond: (controller, block, action) => controller.handleInterceptAction(action),
    },
  ];
}
