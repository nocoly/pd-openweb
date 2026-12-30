import { isTimeStyle } from 'src/utils/domain/control/type';

export const isPlanMode = viewConfig => viewConfig.enablePlanTime && viewConfig.timeMode === 'plan';

// 仅供图表编辑使用，左侧日期列继续使用原始 viewConfig。
export const getTimeBlockConfig = viewConfig => {
  if (!isPlanMode(viewConfig)) return viewConfig;
  const { planStartControl, planEndControl } = viewConfig;
  const startType = isTimeStyle(planStartControl) ? 16 : 15;
  const endType = isTimeStyle(planEndControl) ? 16 : 15;
  return {
    ...viewConfig,
    startId: planStartControl.controlId,
    endId: planEndControl.controlId,
    startControl: planStartControl,
    endControl: planEndControl,
    startType,
    endType,
    startFormat: startType === 16 ? 'YYYY-MM-DD HH:mm' : 'YYYY-MM-DD',
    endFormat: endType === 16 ? 'YYYY-MM-DD HH:mm' : 'YYYY-MM-DD',
    endZeroFormat: endType === 16 ? 'YYYY-MM-DD 00:00' : 'YYYY-MM-DD',
    startDisable: viewConfig.planStartDisable,
    endDisable: viewConfig.planEndDisable,
  };
};

export const getTimeBlockRow = row => (row.chartTime ? { ...row, ...row.chartTime } : row);
