# Mingo Agent

`src/components/Agent` 是新版 Mingo（AI 助手）的对话本体：会话运行时、对话界面、交互卡片协议、场景配置与宿主接入。
产品与组件叫 **Mingo**；协议与接口层沿用 **agent**（`agentService`、`agentName` 与后端接口一致）。

> 旧功能 Bot（`src/components/Mingo/modules/*`、`ChatBot/*`）已冻结，不在本目录，也不得被本目录引用。

## 目录

| 目录 / 文件               | 职责                                                                       |
| ------------------------- | -------------------------------------------------------------------------- |
| `index.jsx`               | 默认导出 `<Agent scene runtime />`：对话入口                               |
| `ChatPanel.jsx`           | 会话容器：取用控制器、同步运行参数、承接头部事件、挂载搭建面板（只做容器） |
| `runtime/`                | 会话运行时，不依赖 React：状态、流式、事件消化、会话加载、后台运行登记     |
| `surface/`                | 对话界面：`MingoPanel`、消息行、输入区、运行确认                           |
| `scenes/`                 | 场景预设与能力（capabilities）                                             |
| `blocks/`                 | 交互卡片的组件登记、统一渲染入口、错误边界                                 |
| `ui/embed/`               | 卡片协议（纯逻辑）、内置卡片类型、内置卡片组件                             |
| `host/`                   | 宿主接入（Host Bridge）：外部页面唯一可用的入口                            |
| `builder/`、`AppBuilder/` | 搭建方案 / 预览面板及其会话状态                                            |
| `agentService.js`         | 接口层：`requestAgentStream`、会话 / 消息接口、头部事件常量                |
| `streamEvents.js`         | 流式事件 → 消息片段（parts）的纯函数                                       |
| `testing/`                | 测试加载器与会话测试夹具                                                   |

`runtime/`、`blocks/`、`scenes/`、`host/`、`surface/`、`builder/` 下单文件不超过 400 行（ESLint `max-lines`）。

## 分层与数据流

```
宿主页面（工具栏入口、落地页、业务页面…）
   │  只经 components/Agent（默认导出）或 components/Agent/host
   ▼
<Agent scene runtime>  ──  ChatPanel（容器）──  surface/MingoPanel（界面）
   │                                   │ useSessionState 订阅
   ▼                                   ▼
runtime/registry（按挂载位持有会话）──  runtime/controller（会话控制器）
                                        │ flows/*  一轮请求（发送、重新生成、确认续传…）
                                        │ events/* 流式事件消化为消息片段
                                        ▼
                               agentService.requestAgentStream（SSE）
```

- **会话状态不在组件里**：消息、运行态、卡片状态都在控制器的 store 中，界面经 `useSyncExternalStore` 订阅。面板卸载、重挂（固定 / 取消固定、窗口模式切换）不丢状态。
- **登记表按挂载位（`scopeKey`）持有控制器**：同一挂载位重新挂载接上同一会话；引用归零后延迟一拍才决定销毁或转后台。
- **同一时间只有一个运行中会话**：新建 / 切换会话等离开当前运行的操作先经 `surface/useRunGuard` 确认。

## 接入一个对话

```jsx
import Agent from 'src/components/Agent';

<Agent scene="drawer" runtime={{ projectId, initialSessionId, onSessionActive }} />;
```

- `scene`（必填）：场景名，见下文。未登记的场景直接报错。
- `runtime`：本次实例参数（会话 id、组织、回调等），与场景配置合并，实例参数优先；可带 `capabilities` 覆盖场景能力。

### 场景（`scenes/index.js`）

| 场景                                    | 用途                             | 要点                                     |
| --------------------------------------- | -------------------------------- | ---------------------------------------- |
| `drawer`                                | 应用内 Mingo 抽屉                | 挂载位 `drawer`，后台运行                |
| `help`                                  | 抽屉内帮助中心                   | 挂载位 `help`，钉住 help-agent，后台运行 |
| `landing`                               | `/mingo` 落地页                  | 三栏布局，会话由 URL 管理                |
| `embedHelp`                             | 对外嵌入的匿名帮助页             | 匿名，不转人工                           |
| `anonPlan`                              | 官网免登录生成方案（PC / H5）    | 匿名 plan agent                          |
| `mobile` / `mobileBuild` / `mobileHelp` | 移动端通用对话 / 创建应用 / 帮助 |                                          |
| `embedded`                              | 业务页面经 host 内嵌             | 不恢复上次会话、不挂搭建面板             |

能力（`capabilities`）只能取以下名称，其余报错：`attachment`、`attachmentAppPicker`、`mention`、`share`、`humanSupport`、`voice`、`restoreLastSession`、`rememberSession`、`appBuilder`、`backgroundRun`。
新增场景：在 `SCENE_PRESETS` 加预设（内置）或调用 `defineScene({ id, preset })`（自定义）。预设写成函数，含文案的配置在使用时才生成。

### 后台运行

开启 `backgroundRun` 的场景（`drawer`、`help`）：**页面不重新加载，任务就不因界面变化而终止**——关闭、收起、点蒙层、浏览器前进后退、面板卸载都只是转入后台；只有用户「停止」或在确认弹窗里选择终止才停。

- 入口经 `setMingoPanelVisible(visible)` 告知面板是否可见，经 `useMingoActivity()` 订阅 `{ running, result }`：
  - 面板不可见且有任务运行 → `running: true`（工具栏图标换成执行中动图）；
  - 面板不可见期间运行结束 → `result: 'done'`（弹出「任务执行完成，点击查看」，不区分成功失败）；
  - 重新可见即清除结果，并让相关会话滚到底部；用户关闭提示调 `dismissMingoActivityResult()`。
- 后台保留的已结束会话按最近使用淘汰（上限 3）；切换账号全部终止；退出登录调 `stopRunningSession()`。
- 运行起止以 `run.abort` 有无为准，`runtime/session.js` 把它包成访问器，切换时经 `controller.subscribeRunning` 通知。

## 交互协议（三层）

| 层               | 用途                             | 形态                                                                                                  | 现有类型                                                                                                                                                                   |
| ---------------- | -------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ① 代码块 JSON    | 模型产出、气泡内展示、随历史恢复 | 回复正文里的 ` ```mingo_embed_data_<type>\n<json>\n``` `；新协议卡片为 ` ```mingo_embed_card_<name> ` | `chart`、`build_app`、`ask`、`modify_plan`、`ask_reply`、`trigger_build_summary`、`block_reply`；新协议 `card_ask`、`card_ask_reply`、`card_confirm`、`card_confirm_reply` |
| ② 后端自定义事件 | 后端编排、持续更新               | SSE 事件经 `streamEvents` 转成消息片段（`part.kind`）                                                 | `build-progress`、`plan-card`、`plan-drift`、`rebuild-confirm`、`error`、`intercept-error`                                                                                 |
| ③ 原生 tool call | 调用动作并把结果交给模型         | **只预留**：`source: 'tool'`、`awaiting` 状态、`getActionDeclarations()`                              | —                                                                                                                                                                          |

选择顺序：需要把结果交给模型 → ③（未开放，现阶段用「作为用户消息回传」）；后端编排、持续变化 → ②；其余 → ①。
后端报文、事件、字段一律不由前端改动（`ask_reply`、`confirmation`、请求参数等原样保留）。

### 类型表

所有卡片类型登记在同一张表（`ui/embed/protocol.js`）：服务层的解析 / 静默 / 用户侧判定与渲染层查同一张表。

| 字段                                 | 含义                                                     | 默认                      |
| ------------------------------------ | -------------------------------------------------------- | ------------------------- |
| `type`                               | 代码块后缀，或事件片段的 `part.kind`                     | 必填                      |
| `source`                             | `code-block` / `event` / `tool`                          | `code-block`              |
| `placement`                          | `inline`（正文内）/ `docked`（固定在输入区，如提问卡）   | `inline`                  |
| `side`                               | `assistant` / `user`（用户侧回传的展示，如 `ask_reply`） | `assistant`               |
| `silent`                             | `true` 或 `(data) => bool`：整段不渲染                   | —                         |
| `interactive`                        | 可回传                                                   | —                         |
| `stoppable`                          | 可「停止」（结束本轮）                                   | —                         |
| `cancelable`                         | 可「取消」（只收起卡片，不终止、不发请求）               | —                         |
| `language`                           | 围栏语言名                                               | `mingo_embed_data_<type>` |
| `respond(controller, block, result)` | 自带回传通道；缺省以 `block_reply` 作为用户消息回传      | —                         |
| `validate(data)`                     | 结构校验；不通过或抛错时退回普通代码块                   | —                         |

- 解析：`parseEmbed` 要求类型已登记、JSON 为非空对象且通过 `validate`。正文渲染、卡片汇总、用户消息分段、固定卡片抽取口径一致。
- 固定卡片按语言名精确匹配（`ask` 不会命中 `ask_reply`），容错流式未闭合与模型漏写结尾 ```。
- 新协议卡片（`mingo_embed_card_` 前缀）与旧前缀并存：类型 id 加 `card_` 前缀避免与同名旧类型冲突，经 `language` 对应围栏语言名；旧类型不变。
- 内置类型不可被覆盖（`defineBlockType` / `registerMingoBlock` 同名报错）。

### 卡片（block）

会话里的卡片由 `controller.getBlocks()`（宿主用 `useMingoBlocks(session)`）汇总：

```js
{ id, type, source, data, status: 'streaming' | 'ready' | 'awaiting' | 'done' | 'error', anchor: { messageId } }
```

- id：代码块优先取数据里的 `id`，否则「消息 id + 类型 + 内容指纹」；事件卡为「消息 id + 类型 + 同类序号」；拦截卡为 `intercept-error`。
- 已回传过（历史里有对应 `block_reply`）的卡片状态为 `done`；事件卡以 `part.status === 'resolved'` 为完成。
- 回传：`controller.respond(blockId, result)` 先走类型自带的 `respond`，否则发出 `block_reply` 用户消息（续上卡片所在回复的 agent）。tool 类型暂不支持回传。

### 卡片组件的入参

所有卡片组件统一收到：

| 入参              | 说明                                                                     |
| ----------------- | ------------------------------------------------------------------------ |
| `id`              | 卡片 id；只读场景（分享页等）可能为空                                    |
| `data`            | 代码块解析出的数据，或事件片段本身                                       |
| `status`          | 见上                                                                     |
| `respond(result)` | 回传；只有可交互、未完成、非流式且有会话上下文时才提供，没有时卡片应只读 |

代码块卡片另有 `isStreaming`、`docked`、`onStop`；事件卡片另有 `message` 与渲染方按需提供的 `env`（如打开预览）。
每张卡片外层都有错误边界：渲染出错只替换为「卡片加载失败」，数据变化后重试，不影响整个对话面板。

## 新增自定义卡片

### 方式一：宿主登记（推荐，业务页面自己的卡片）

````jsx
import { Card, Col, Row } from 'ming-ui/antd-components';
import { registerMingoBlock } from 'src/components/Agent/host';

function ViewCandidates({ data, status, respond }) {
  return (
    <Row gutter={[12, 12]}>
      {data.items.map(item => (
        <Col key={item.id} span={12}>
          <Card title={item.name} onClick={respond ? () => respond({ viewId: item.id }) : undefined} />
        </Col>
      ))}
    </Row>
  );
}

// 模块加载或宿主挂载时登记一次；返回移除函数，宿主卸载时调用
const removeBlock = registerMingoBlock({
  type: 'view_candidates', // 模型输出 ```mingo_embed_data_view_candidates
  component: ViewCandidates,
  validate: data => Array.isArray(data.items),
  interactive: true,
  // 可选：自带回传通道；缺省则以 block_reply 作为用户消息发回给模型
  respond: (controller, block, result) => controller.executeAction('view.apply', result),
});
````

- `type` 不得与内置类型同名；`component` 必填。
- 需要宿主业务能力（如真正添加视图）时，用 `useMingoAction(session, { name, description, parameters, execute })` 登记宿主动作，卡片的 `respond` 里经 `controller.executeAction(name, args)` 调用。动作参数按工具格式声明，将来可直接作为 client tools 下发。
- 模型何时输出该代码块、数据结构是什么，需与后端 agent 的提示词约定，不在前端。

### 方式二：内置卡片（所有入口通用）

1. **类型**：在 `ui/embed/builtinTypes.js` 的 `getBuiltinBlockTypes()` 里加一项（只放元信息，不引 React 组件——服务层也读这张表）。
2. **组件**：在 `ui/embed/` 新建组件；需要流式占位时另导出骨架组件。
3. **登记组件**：在 `blocks/builtins.jsx` 的 `ensureBuiltinBlocks()` 里调用 `registerBuiltinComponent({ type, component, skeleton })`。
4. **测试**：`blocks/blocks.test.js` 第一组用例严格比对内置代码块后缀清单，加入新类型并补解析 / 校验用例。

以下无需改动、会自动生效：正文代码块分发（`ui/CodeBlock.jsx`）、流式骨架、用户消息分段、只读分享页（`EmbedCard`）、卡片汇总与 `useMingoBlocks`。

### 新增事件卡片（②）

除上述登记外，还需在 `streamEvents.js` 把对应 SSE 事件转成消息片段（`part.kind` 即类型名），并在 `runtime/events/` 接入事件消化。事件名需与后端约定。

## 宿主接入（`host/`）

外部页面只能引用 `src/components/Agent`（默认导出）与 `src/components/Agent/host`，不得深入 `runtime/`、`blocks/`、`scenes/`、`surface/`、`builder/`、`ui/`（`eslint.config.js` 拦截；已有的 `ui/` 引用文件单独豁免，新代码不得新增）。

| 接口                                                                             | 用途                                                            |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `useMingoSession({ scene, runtime, scopeKey })`                                  | 取用（必要时创建）宿主会话；`scopeKey` 相同的宿主与面板共用会话 |
| `<MingoPanel session>`                                                           | 挂载该会话的对话面板（按需加载）                                |
| `useMingoSessionState(session, selector)`                                        | 订阅会话状态（selector 须返回稳定引用）                         |
| `useMingoBlocks(session)`                                                        | 订阅会话里的卡片                                                |
| `useMingoAction(session, action)`                                                | 登记宿主动作，挂载期间有效                                      |
| `session.send / stop / quote / removeQuote / setContext / respond / stopBlock`   | 发消息、停止、引用对象、提供上下文、回传卡片                    |
| `registerMingoBlock(definition)`                                                 | 登记新卡片类型与组件                                            |
| `confirmLeaveRunningSession(modal, action)`                                      | 运行中先确认再执行（`modal` 为调用方 `Modal.useModal()` 实例）  |
| `hasRunningSession()` / `stopRunningSession()`                                   | 是否有运行中会话 / 终止（如退出登录）                           |
| `useMingoActivity()` / `setMingoPanelVisible()` / `dismissMingoActivityResult()` | 入口的后台活动与结果提示                                        |

- 引用（`quote`）随下一条消息并入请求 `context.mentions`；宿主上下文（`setContext`）并入 `context`。不新增请求参数，匿名会话不发送。
- 面板内置的宿主动作：图表「保存到应用」（`chart.save`，见 `surface/hostActions.js`）。

## 测试

```bash
npm run test:agent
```

`testing/runAll.js` 自动收集本目录下所有 `*.test.js`，各自独立进程执行。测试经 `testing/loadModule.js` 用 babel 转译并按真实 import 关系加载，浏览器依赖按 specifier stub（见 `testing/sessionHarness.js`）。

- `streamReplay.test.js`：以 `SSEResponse/plan.txt`、`build.txt` 回放真实 SSE，作为流式链路的等价性基准。
- `runtime/*.test.js`：控制器、流程、事件、后台运行；`blocks/*.test.js`：卡片协议与扩展契约；`scenes/`、`host/` 各自对应。
- 仓库没有 jsdom：组件以服务端渲染（`react-dom/server`）或运行时单测覆盖；交互与样式需在浏览器验证。

## 注意事项

- **卡片登记要按名调用**：`package.json` 的 `sideEffects` 只声明样式，纯副作用 import 会被摇掉。内置组件经使用方调用 `ensureBuiltinBlocks()` 登记。
- **对外导出写成真实实现或 `export ... from`**：「先 import 再 `export { a as b }`」在开发构建里会被当作重导出优化掉，引用方拿到 `undefined`。
- **不在模块顶层执行 `_l()`**：语言包可能晚于模块加载；含文案的配置写成函数，在使用时生成。
- **事件 / 代码块协议不改后端字段**：新增能力优先登记新类型，不改现有报文。
- **`ChatPanel.jsx` 只做容器**：新逻辑放进 `runtime/`（会话行为）或 `surface/`（界面），不要往容器里堆分支。
