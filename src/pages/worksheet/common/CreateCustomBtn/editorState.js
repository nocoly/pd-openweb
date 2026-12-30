import _ from 'lodash';
import { SYS } from 'src/utils/domain/control/widget';
import { COLORS, ICONS } from './config';

const TRACKED_KEYS = [
  'name',
  'icon',
  'color',
  'desc',
  'clickType',
  'advancedSetting',
  'showType',
  'verifyPwd',
  'enableConfirm',
  'doubleConfirm',
  'filters',
  'isAllView',
  'iconUrl',
  'writeControls',
  'addRelationControlId',
  'relationControl',
  'writeType',
  'writeObject',
  'workflowType',
  'isBatch',
];
const RESET_KEYS = TRACKED_KEYS.concat(['widgetList', 'isEdit', 'btnId', 'cloneInfo', 'initParams']);

export function createEditorState(props) {
  const { btnDataInfo = {}, viewId, isListOption, isEdit } = props;
  const {
    name = '',
    showType = 1,
    clickType = 1,
    workflowType = 1,
    filters = [],
    writeObject = '',
    relationControl = '',
    writeType = '',
    addRelationControl = '',
    writeControls = [],
    desc = '',
    enableConfirm,
    verifyPwd,
    isBatch,
  } = btnDataInfo;
  let { advancedSetting = {} } = btnDataInfo;

  if (!isEdit && viewId && props.from !== 'formset') {
    const views = JSON.stringify([viewId]);
    advancedSetting = isListOption ? { listviews: views } : { detailviews: views };
  }

  advancedSetting = {
    ...advancedSetting,
    remarkrequired: isEdit ? advancedSetting.remarkrequired : '1',
    remarkname: advancedSetting.remarkname || _l('操作原因'),
    tiptext: advancedSetting.tiptext || _l('操作完成'),
  };
  const doubleConfirm = {
    confirmMsg: btnDataInfo.confirmMsg || _l('你确认执行此操作吗？'),
    cancelName: btnDataInfo.cancelName || _l('取消'),
    sureName: btnDataInfo.sureName || _l('确认'),
  };
  const isAllView = btnDataInfo.isAllView || (!props.btnId && props.from === 'formset' ? 1 : 0);
  const state = {
    saveLoading: false,
    isErrer: false,
    isShowBtnFilterDialog: false,
    workflowId: '',
    showDoubleConfirmDialog: false,
    showAppointDialog: false,
    relationControls: [],
    showWorkflowDialog: false,
    filterItemTexts: [],
    flowName: '',
    flowEnabled: false,
    relationWorksheetInfo: {},
    showCustomIcon: false,
    name,
    showType,
    clickType,
    workflowType,
    filters,
    enableConfirm,
    verifyPwd,
    advancedSetting,
    doubleConfirm,
    writeObject,
    relationControl,
    writeType,
    addRelationControlId: addRelationControl,
    writeControls,
    widgetList: (props.worksheetControls || []).filter(item => !SYS.includes(item.controlId)),
    isEdit,
    btnId: props.btnId,
    color: isEdit ? btnDataInfo.color || COLORS[2] : COLORS[0],
    icon: btnDataInfo.icon || ICONS[0],
    iconUrl: btnDataInfo.iconUrl || '',
    desc,
    isAllView,
    isBatch,
  };

  return {
    ...state,
    cloneInfo: { advancedSetting, doubleConfirm },
    initParams: { ..._.pick(state, TRACKED_KEYS), writeControls: _.cloneDeep(writeControls) },
  };
}

export const hasActionChanged = state => !_.isEqual(state.initParams, _.pick(state, TRACKED_KEYS));

export const isDuplicateButtonName = (name, btnId, btnList = []) =>
  (Array.isArray(btnList) ? btnList : []).some(item => item.name === name && item.btnId !== btnId);

export function editorReducer(state, action) {
  if (action.type === 'reset') return { ...state, ..._.pick(action.value, RESET_KEYS) };
  if (action.type === 'patch') {
    const patch = typeof action.value === 'function' ? action.value(state) : action.value;
    return { ...state, ...patch };
  }

  return state;
}
