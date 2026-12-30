// 会话事件总线：会话逻辑发出的面板事件先在会话内消化（搭建面板状态、应用元信息、打开方案版本），
// 再转发给界面订阅方（如移动端总览）。界面未挂载 / 后台运行期间照常消化，不丢事件。
import { BUILDER_TOPICS, reduceBuilderEvent } from '../builder/builderState';
import { applyAppMeta, openPlanVersion } from './planVersions';

const NOOP_BUS = { emit() {} };

export function createSessionBus(ctx) {
  let uiBus = NOOP_BUS;

  return {
    // 挂上 / 摘下界面总线
    connect(bus) {
      uiBus = bus || NOOP_BUS;
    },
    emit(topic, payload) {
      if (BUILDER_TOPICS.includes(topic)) {
        ctx.set.builder(builder => reduceBuilderEvent(builder, topic, payload));
        // 方案文件随搭建面板同步给请求 context（原 builder:files-sync）：仅在搭建面板挂载时同步，
        // 未挂搭建面板的入口（移动端等）仍只在点「生成应用」时带上文件，与原行为一致
        if (topic.startsWith('file:') && ctx.deps.syncBuilderFiles) ctx.run.files = ctx.getState().builder.files;
      }

      if (topic === 'app:meta') applyAppMeta(ctx, payload);
      if (topic === 'builder:open') openPlanVersion(ctx, payload);
      uiBus.emit(topic, payload);
    },
  };
}
