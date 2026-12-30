import React, { Fragment, useEffect, useRef, useState } from 'react';
import _ from 'lodash';
import { LoadDiv } from 'ming-ui';
import { Select } from 'ming-ui/antd-components';
import homeAppApi from 'src/api/homeApp';
import processApi from 'src/pages/workflow/api/process';
import processVersionApi from 'src/pages/workflow/api/processVersion';
import customApi from 'statistics/api/custom';
import { useSelectPBPDialog } from 'src/pages/workflow/components/selectPBPDialog';
import { isSandboxEnvironment } from 'src/utils/domain/app/sandbox';
import ProcessInput from './ProcessInput';

const EMPTY_LIST = [];
const getOtherPBC = () => [
  {
    label: _l('其它应用下的封装业务流程'),
    value: 'other',
    className: 'textSecondary',
  },
];

const getProcessErrorMessage = error => {
  const message = error?.errorMessage || _l('获取业务流程失败');

  return isSandboxEnvironment() ? `${message}${_l('，或流程所属应用未开启沙盒')}` : message;
};

export default function SelectProcess(props) {
  const { open: openSelectPBPDialog, holder: selectPBPDialogHolder } = useSelectPBPDialog();
  const { appId, projectId, btnSetting, setBtnSetting } = props;
  const { id: buttonId, processId, config = {} } = btnSetting;
  const needsProcessList = config.text === 2 || btnSetting.action === 6;
  const latestProps = useRef({ btnSetting, setBtnSetting });
  const [listData, setListData] = useState(null);
  const [processData, setProcessData] = useState(null);
  const processList = listData?.appId === appId ? listData.items : EMPTY_LIST;
  const currentProcess =
    processData?.buttonId === buttonId &&
    processData?.processId === processId &&
    processData?.appId === appId &&
    processData?.projectId === projectId
      ? processData
      : null;
  const inputList = currentProcess?.inputList || EMPTY_LIST;
  const otherAppProcess = currentProcess?.otherAppProcess;
  const processLoading = Boolean(processId && !currentProcess);
  const processError = currentProcess?.error || (listData?.appId === appId ? listData.error : '');

  useEffect(() => {
    latestProps.current = { btnSetting, setBtnSetting };
  }, [btnSetting, setBtnSetting]);

  useEffect(() => {
    if (!needsProcessList) return;
    let active = true;

    processVersionApi
      .list({
        relationId: appId,
        processListType: 10,
      })
      .then(data => {
        if (!active) return;
        const { processList = [] } = data[0] || {};
        setListData({
          appId,
          items: processList.map(item => ({ label: item.name, value: item.id })),
          error: '',
        });
      })
      .catch(error => {
        if (active) setListData({ appId, items: [], error: getProcessErrorMessage(error) });
      });

    return () => {
      active = false;
    };
  }, [appId, needsProcessList]);

  useEffect(() => {
    if (!processId) return;
    let active = true;
    const requestState = { buttonId, processId, appId, projectId };

    const loadProcess = async () => {
      let nextProcess = { ...requestState, inputList: [], error: '' };

      try {
        const { inputs: savedInputs = [], inputsIsEdit } = latestProps.current.btnSetting.config || {};
        let inputs = savedInputs;

        if (!inputsIsEdit) {
          inputs = await customApi.transformControlValue({
            companyId: projectId,
            controls: inputs,
          });
          if (!active) return;
        }

        const data = await processApi.getProcessApiInfo({ processId });
        if (!active) return;
        const processInputs = data.inputs.filter(
          item => [2, 6, 9, 16, 26, 27, 36, 48].includes(item.type) && !item.dataSource,
        );
        const latest = latestProps.current;
        const latestConfig = latest.btnSetting.config || {};
        if (inputsIsEdit) inputs = latestConfig.inputs || [];
        latest.setBtnSetting({
          ...latest.btnSetting,
          config: {
            ...latestConfig,
            inputsIsEdit: true,
            inputs: processInputs.map(item => {
              const input = _.find(inputs, { controlId: item.controlId });
              return { ...item, value: input ? input.value : [] };
            }),
          },
        });
        nextProcess = {
          ...nextProcess,
          inputList: processInputs.map(item => ({
            text: item.controlName,
            value: item.controlId,
            required: item.required,
          })),
        };
        setProcessData(nextProcess);
        if (data.relationId !== appId) {
          const app = await homeAppApi.getApp({ appId: data.relationId });
          if (!active) return;
          setProcessData({
            ...nextProcess,
            otherAppProcess: { appName: app.name, processName: data.name },
          });
        }
      } catch (error) {
        if (active) setProcessData({ ...nextProcess, error: getProcessErrorMessage(error) });
      }
    };

    loadProcess();
    return () => {
      active = false;
    };
  }, [appId, buttonId, processId, projectId]);

  const changeProcessId = value => {
    setBtnSetting({
      ...btnSetting,
      processId: value,
      config: {
        ...config,
        inputs: [],
      },
    });
  };

  return (
    <Fragment>
      {selectPBPDialogHolder}
      <div className="settingItem">
        <div className="settingTitle">{_l('选择业务流程')}</div>
        <Select
          showPopupSearch
          optionFilterProp="label"
          value={processId}
          status={processError ? 'error' : undefined}
          options={[...processList, ...getOtherPBC()]}
          labelRender={
            processError
              ? () => processError
              : otherAppProcess
                ? () => (
                    <Fragment>
                      <span>{otherAppProcess.processName}</span>
                      <span className="textSecondary mLeft5">{`(${otherAppProcess.appName})`}</span>
                    </Fragment>
                  )
                : undefined
          }
          onChange={value => {
            if (value === processId) return;
            if (value === 'other') {
              openSelectPBPDialog({ appId, companyId: projectId, onOk: data => changeProcessId(data.selectPBCId) });
            } else {
              changeProcessId(value);
            }
          }}
          style={{ width: '100%', background: 'var(--color-background-primary)' }}
          placeholder={processError || _l('请选择业务流程')}
          notFoundContent={processError || _l('暂无业务流程，请先在应用里创建')}
        />
      </div>
      {processLoading ? (
        <LoadDiv />
      ) : (
        inputList.map(item => (
          <ProcessInput
            key={item.value}
            projectId={projectId}
            item={item}
            action={btnSetting.action}
            inputData={_.find(_.get(btnSetting, ['config', 'inputs']) || [], { controlId: item.value }) || []}
            onChange={value => {
              const inputs = _.get(btnSetting, ['config', 'inputs']) || [];
              const newInputs = inputs.map(input => {
                if (input.controlId === item.value) {
                  return { ...input, value };
                } else {
                  return input;
                }
              });
              setBtnSetting({
                ...btnSetting,
                config: {
                  ...config,
                  inputsIsEdit: true,
                  inputs: newInputs,
                },
              });
            }}
          />
        ))
      )}
    </Fragment>
  );
}
