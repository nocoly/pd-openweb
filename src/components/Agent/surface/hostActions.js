// 面板内置的宿主动作：图表「保存到应用」。登记在会话上，卡片按名调用（见 runtime/host.js）。
import { saveChart } from '../ui/embed/chartSave';

export const CHART_SAVE_ACTION = 'chart.save';

// 用工厂生成：description 含文案，不在模块顶层固化翻译
export function createChartSaveAction() {
  return {
    name: CHART_SAVE_ACTION,
    description: _l('把图表保存到所属工作表，或保存到自定义页面'),
    parameters: {
      type: 'object',
      properties: { payload: { type: 'object', description: 'createChart 请求体' } },
      required: ['payload'],
    },
    execute: ({ payload } = {}) => saveChart(payload),
  };
}
