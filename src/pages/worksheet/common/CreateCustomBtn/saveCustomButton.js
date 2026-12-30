import _ from 'lodash';
import sheetAjax from 'src/api/worksheet';
import { formatControlsData } from 'src/utils/domain/control/normalization';
import { formatValuesOfCondition } from 'src/utils/domain/worksheet/filterValue';
import { formatNewRecordWriteControls } from './components/newRecordDefaultUtils';

export function getNewRecordTargetControls(state) {
  const { writeObject, widgetList = [], relationControls = [], addRelationControlId } = state;
  const sourceControls = writeObject === 1 ? widgetList : relationControls;
  const relationControl = sourceControls.find(control => control.controlId === addRelationControlId);

  if (!relationControl?.dataSource) return Promise.reject();

  return sheetAjax
    .getWorksheetInfo({
      worksheetId: relationControl.dataSource,
      getTemplate: true,
      ...(relationControl.appId ? { appId: relationControl.appId } : {}),
    })
    .then(data => {
      const controls = _.get(data, 'template.controls');
      if (!data.worksheetId || !Array.isArray(controls)) return Promise.reject();
      return controls;
    });
}

async function formatWriteControls(state, sheetInfo) {
  const { writeControls = [], writeType } = state;

  if (writeType === 2 && writeControls.length) {
    const controls = await getNewRecordTargetControls(state);
    return formatNewRecordWriteControls({ writeControls, controls });
  }

  if (writeType === 2) return writeControls;

  return writeControls.map(item => {
    const control =
      (_.get(sheetInfo, 'template.controls') || []).find(({ controlId }) => controlId === item.controlId) || {};

    return {
      ...item,
      defsource: _.get(
        formatControlsData([{ ...control, advancedSetting: { defsource: item.defsource } }])[0],
        'advancedSetting.defsource',
      ),
    };
  });
}

function buildSaveParams(state, props) {
  return {
    btnId: state.btnId || '',
    name: state.name.trim(),
    worksheetId: props.worksheetId,
    filters: state.filters.map(formatValuesOfCondition),
    confirmMsg: _.get(state, 'doubleConfirm.confirmMsg'),
    sureName: _.get(state, 'doubleConfirm.sureName'),
    cancelName: _.get(state, 'doubleConfirm.cancelName'),
    workflowId: state.workflowId || '',
    desc: state.desc.trim(),
    appId: props.appId,
    ..._.pick(state, [
      'isAllView',
      'color',
      'icon',
      'iconUrl',
      'writeControls',
      'addRelationControlId',
      'relationControl',
      'writeType',
      'writeObject',
      'clickType',
      'showType',
      'advancedSetting',
      'enableConfirm',
      'verifyPwd',
      'workflowType',
      'isBatch',
    ]),
  };
}

export async function saveCustomButton({ state, props, setState, getProcessByTriggerId }) {
  const { btnId, relationControl = '', relationWorksheetInfo = {} } = state;

  if (state.saveLoading || !state.name) return;
  if (state.isErrer) {
    alert(_l('按钮名称重名，请重新修改'), 3);
    return;
  }

  setState({ saveLoading: true });
  const sheetInfo = relationControl ? relationWorksheetInfo : props.currentSheetInfo;
  let writeControls;

  try {
    writeControls = await formatWriteControls(state, sheetInfo);
  } catch {
    setState({ saveLoading: false });
    alert(_l('关联表字段加载失败，请稍后重试'), 3);
    return;
  }

  let params = buildSaveParams(state, props);
  const savedButtonId = await sheetAjax.saveWorksheetBtn({
    ..._.omit(params, ['iconUrl']),
    writeControls,
  });

  setState({
    saveLoading: false,
    cloneInfo: { advancedSetting: state.advancedSetting, doubleConfirm: state.doubleConfirm },
  });
  params = {
    ...params,
    filters: state.filters,
    btnId: savedButtonId,
    addRelationControl: state.addRelationControlId,
  };

  const openWorkflow = triggerId => {
    getProcessByTriggerId(
      workflowId => {
        props.updateCustomButtons({ ...params, workflowId }, !btnId);
        setState({ showWorkflowDialog: true });
      },
      true,
      triggerId,
    );
  };

  if (!btnId && !(state.workflowType === 2 && state.clickType === 3)) {
    setState({ btnId: savedButtonId, isEdit: true });
    props.onChangeEditStatus(true);
    openWorkflow(savedButtonId);
    return;
  }

  if ((state.workflowType === 1 || state.clickType === 1) && state.isEdit && !state.flowName) {
    openWorkflow(savedButtonId);
    return;
  }

  props.updateCustomButtons(params, !btnId);
  props.onClose();
}
