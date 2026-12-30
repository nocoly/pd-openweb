// 【临时 mock，上线前删除】后端新协议未就绪时，前端模拟流式回复以联调 mingo_embed_card_ask / mingo_embed_card_confirm。
// 开启：localStorage.setItem('mingoMockCard', '1') 后刷新；关闭：localStorage.removeItem('mingoMockCard')。
// 指令：/mock ask（提问卡）、/mock confirm（确认卡）、/mock long（长正文 + 提问卡，测滚动与遮挡）、
// /mock delivery（多项交付卡片）、/mock delivery one（单项交付卡片）。
// 卡片作答 / 同意执行的回传也被拦截，返回一段模拟续写。

const FENCE = '```';

const ASK_DATA = {
  questions: [
    {
      id: 'views',
      header: '视图规划（单选）',
      title: '要给《抽奖活动表》增加哪种视图？',
      options: [
        { label: '看板视图', desc: '按抽奖状态分组，可拖拽调整', isRecommended: true },
        { label: '日历视图', desc: '按抽奖时间查看活动安排' },
        { label: '画廊视图', desc: '以奖品图片为封面展示' },
      ],
    },
    {
      id: 'notify',
      header: '通知方式（多选）',
      title: '中奖后通过哪些方式通知中奖人？',
      multiple: true,
      options: [
        { label: '短信', desc: '需配置短信签名', isRecommended: true },
        { label: '站内消息' },
        { label: '邮件', desc: '需中奖人填写邮箱' },
      ],
    },
    { id: 'extra', header: '补充说明', title: '还有其他要求吗？（纯输入题）' },
  ],
};

const CONFIRM_DATA = {
  header: '方案确认',
  summary:
    '新建《抽奖活动表》《中奖名单表》，抽出 10 位幸运观众；\n配置工作流：《中奖名单表》新增记录时自动给中奖人发送短信通知。',
};

const LONG_TEXT = Array.from(
  { length: 40 },
  (_, i) => `${i + 1}. 这是用于测试滚动的第 ${i + 1} 段正文，确认提问卡出现后最后一行落在卡片顶部、不被遮盖。\n`,
).join('');

function fence(language, data) {
  return `${FENCE}${language}\n${JSON.stringify(data)}\n${FENCE}`;
}

// 交付卡片：真实存在的应用 / 工作表 / 视图 id（可点开验证跳转），文件含一个实时地址、一个无效 artifact（验证失败提示）
const MOCK_APP = '86892856-1fb7-4cee-b4a9-36caa9e8798a';
const MOCK_SHEET = '5cc59abed9bf1f00013c2714';
const DELIVERY_ITEMS = [
  {
    type: 'view',
    id: '6327e57bea07b7581b06d383',
    name: 'VIP贵宾核销名单',
    action: 'create',
    status: 'succeeded',
    appId: MOCK_APP,
    worksheetId: MOCK_SHEET,
    canOpen: true,
  },
  {
    type: 'worksheet',
    id: MOCK_SHEET,
    name: '报名与门票',
    action: 'update',
    status: 'succeeded',
    appId: MOCK_APP,
    canOpen: true,
  },
  {
    type: 'role',
    id: 'role-mock',
    name: '现场核销组',
    action: 'update',
    status: 'partial',
    appId: MOCK_APP,
    canOpen: true,
  },
  {
    type: 'workflow',
    id: 'flow-mock',
    name: 'flow-mock',
    action: 'create',
    status: 'failed',
    appId: MOCK_APP,
    canOpen: false,
  },
  {
    type: 'custom_page',
    id: 'page-mock',
    name: '旧驾驶舱',
    action: 'delete',
    status: 'succeeded',
    appId: MOCK_APP,
    canOpen: false,
  },
  {
    type: 'file',
    id: 'f1',
    name: '2026年3季度订单汇总.xlsx',
    action: 'generate',
    status: 'succeeded',
    canOpen: true,
    downloadUrl: 'https://www.mingdao.com/favicon.ico',
  },
  {
    type: 'file',
    id: 'f2',
    name: '核销说明.pptx',
    action: 'generate',
    status: 'succeeded',
    canOpen: true,
    artifactId: 'artifact-mock',
    versionId: 'v-mock',
    path: 'out/核销说明.pptx',
  },
  { type: 'unknown_type', id: 'x', name: '未知类型（不应展示）', action: 'create', status: 'succeeded', canOpen: true },
];

function delivery(items) {
  return `${FENCE}mingo_embed_data_delivery\n${JSON.stringify({ schemaVersion: 1, resultId: 'mock', items })}\n${FENCE}`;
}

function replyFor(message) {
  const text = typeof message === 'string' ? message.trim() : '';

  if (text.includes(`${FENCE}mingo_embed_card_ask_reply`)) {
    return `已收到你的选择（mock）：\n\n${FENCE}json\n${text.split('\n').slice(1, -1).join('\n')}\n${FENCE}\n\n下面整理执行方案：\n\n${fence('mingo_embed_card_confirm', CONFIRM_DATA)}`;
  }

  if (text.includes(`${FENCE}mingo_embed_card_confirm_reply`))
    return `好的，开始按方案执行（mock）：创建表、配置工作流……\n\n<workEnd />\n\n执行完成，两张表与工作流均已就绪。\n\n${delivery(DELIVERY_ITEMS)}`;
  if (text === '/mock ask')
    return `我先了解当前应用结构，有几个问题需要你确认：\n\n${fence('mingo_embed_card_ask', ASK_DATA)}`;
  if (text === '/mock confirm') return `方案已整理好，请确认：\n\n${fence('mingo_embed_card_confirm', CONFIRM_DATA)}`;
  if (text === '/mock delivery') return `已完成「报名与门票」的视图与权限调整（mock）。\n\n${delivery(DELIVERY_ITEMS)}`;
  if (text === '/mock delivery one') return `已新建视图（mock）。\n\n${delivery(DELIVERY_ITEMS.slice(0, 1))}`;
  if (text === '/mock long')
    return `${LONG_TEXT}\n还需要你确认几个问题：\n\n${fence('mingo_embed_card_ask', ASK_DATA)}`;
  return null;
}

export function getMockCardReply(message) {
  try {
    if (localStorage.getItem('mingoMockCard') !== '1') return null;
  } catch {
    return null;
  }

  return replyFor(message);
}

const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);

    if (signal)
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(timer);
          reject(new DOMException('Aborted', 'AbortError'));
        },
        { once: true },
      );
  });

// 按小块吐 text-delta（模拟流式，可观察骨架 → 卡片），最后发 completed
export async function playMockCardReply(reply, { onEvent, signal, agentName = 'mock-card' }) {
  const event = (eventName, payload) => onEvent && onEvent({ eventName, payload, receivedAt: Date.now() });

  event('route-selected', { eventType: 'route-selected', agentName, data: { agentName } });
  for (let i = 0; i < reply.length; i += 120) {
    await sleep(30, signal);
    event('text-delta', { eventType: 'text-delta', agentName, delta: reply.slice(i, i + 120) });
  }

  event('completed', { eventType: 'completed', agentName, data: { routeAgent: agentName } });
}
