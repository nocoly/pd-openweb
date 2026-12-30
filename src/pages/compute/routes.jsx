import { addSubPathOfRoute } from 'src/utils/platform/navigation/path';
import Auth from './ComputeDetail/Auth';
import Backend from './ComputeDetail/Backend';
import ComputeConsumption from './ComputeDetail/Consumption';
import Logs from './ComputeDetail/Logs';
import Overview from './ComputeDetail/Overview';
import Website from './ComputeDetail/Website';
import { COMPUTE_CONSUMPTION_PATH, COMPUTE_DETAIL_PATH } from './core/detailPath';

export const getComputeDetailRoutes = () => [
  { path: addSubPathOfRoute(COMPUTE_DETAIL_PATH), icon: 'custom_assessment', label: _l('概览'), component: Overview },
  {
    path: addSubPathOfRoute(`${COMPUTE_DETAIL_PATH}/website`),
    icon: 'web_24dp_E3E3E3',
    label: _l('网站应用'),
    component: Website,
  },
  {
    path: addSubPathOfRoute(`${COMPUTE_DETAIL_PATH}/backend`),
    exact: false,
    icon: 'dns1',
    label: _l('后端服务'),
    component: Backend,
  },
  { path: addSubPathOfRoute(`${COMPUTE_DETAIL_PATH}/auth`), icon: 'people_5', label: _l('身份认证'), component: Auth },
  { path: addSubPathOfRoute(`${COMPUTE_DETAIL_PATH}/logs`), icon: 'wysiwyg', label: _l('日志监控'), component: Logs },
  {
    path: addSubPathOfRoute(COMPUTE_CONSUMPTION_PATH),
    icon: 'stats_bar_chart',
    label: _l('用量与消费'),
    component: ComputeConsumption,
    requiresBilling: true,
  },
];
