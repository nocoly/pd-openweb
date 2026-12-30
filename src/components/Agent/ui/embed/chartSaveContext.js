import { createContext, useContext } from 'react';

// 图表卡片「保存」入口的运行环境，由会话面板注入。
// save：会话里登记了宿主动作 chart.save 时为执行函数（({ payload }) => Promise<{ ok, message }>），否则 null。
// 默认 save=null：分享只读页、旧 Bot、公开漏斗等没有登记该动作的场景天然不显示保存入口，不必逐个入口去关。
// projectId 供「保存到自定义页面」拉应用列表用（为空时由调用侧兜底取当前组织）。
const ChartSaveContext = createContext({ save: null, projectId: '' });

export const ChartSaveProvider = ChartSaveContext.Provider;

export function useChartSaveEnv() {
  return useContext(ChartSaveContext);
}
