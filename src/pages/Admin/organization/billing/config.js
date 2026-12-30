import moment from 'moment';
import { getTimeZone } from 'src/utils/platform/runtime/timeZone';
import { orderRecordPaidTypeDropdownData, orderRecordRechargeTypeDropdownData } from '../billCenter/billInfo/config';

const getTypes = types =>
  types
    .filter(item => item.value !== 0)
    .map(item => ({
      value: item.value,
      get label() {
        return item.text;
      },
    }));

export const PURCHASE_TYPES = getTypes(orderRecordPaidTypeDropdownData);
export const CREDIT_TYPES = getTypes(orderRecordRechargeTypeDropdownData);

// 在实际展示时翻译，供账户首页和新旧账务页共用。
export const getAIWelfarePointTip = () =>
  _l(
    '「AI 福利点」为平台赠送额度（1福利点=1信用点），用于抵扣 Mingo AI 功能及 Compute 费用；使用时会优先消耗 AI 福利点，额度用尽后再从信用点扣费。',
  );

export const getAITypes = () => [
  { value: 'app-build', label: _l('应用搭建') },
  { value: 'app-plan-builder', label: _l('应用规划') },
  { value: 'app-query', label: _l('数据查询') },
  { value: 'worksheet-generate', label: _l('创建工作表') },
  { value: 'record-create', label: _l('创建记录') },
  { value: 'app-info-rename', label: _l('优化名称和图标') },
  { value: 'worksheet-example-data', label: _l('生成示例数据') },
  { value: 'app-translate', label: _l('应用翻译') },
  { value: 'app-diagnostics', label: _l('应用诊断') },
  { value: 'compute', label: _l('Compute 搭建') },
  { value: 'compute-runtime', label: _l('Compute 运行') },
];

export const CHANNEL_TYPES = [
  { value: 'workflow', label: _l('工作流') },
  { value: 'worksheet', label: _l('工作表') },
  { value: 'externalPortal', label: _l('外部门户') },
  { value: 'mingo', label: _l('Mingo') },
  { value: 'HAPCompute', label: 'HAPCompute' },
];

export const getAITypeLabel = type =>
  getAITypes().find(item => item.value === (type === 'build-app' ? 'app-build' : type))?.label || type || '-';

export const getChannelLabel = channel => CHANNEL_TYPES.find(item => item.value === channel)?.label || channel || '-';

// 将账务筛选自然日附着到个人时区零点，避免按浏览器时区转换后日期发生偏移。
export const formatBillingDate = date => {
  if (!date) return '';

  const { userZone } = getTimeZone();

  return moment(date).utcOffset(userZone, true).startOf('day').format('YYYY-MM-DDTHH:mm:ssZ');
};

export const createDefaultDateInfo = (now = moment()) => {
  const start = moment(now).subtract(5, 'months').startOf('month');
  const end = moment(now);

  return {
    startDate: start.format('YYYY-MM-DD'),
    endDate: end.format('YYYY-MM-DD'),
    value: 8,
  };
};
