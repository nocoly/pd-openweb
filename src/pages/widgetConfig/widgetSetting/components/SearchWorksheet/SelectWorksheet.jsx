import React, { useEffect } from 'react';
import { useSetState } from 'react-use';
import _ from 'lodash';
import styled from 'styled-components';
import { Modal, Select } from 'ming-ui/antd-components';
import appManagementAjax from 'src/api/appManagement';
import homeAppAjax from 'src/api/homeApp';

const getConfig = () => [
  {
    text: _l('应用'),
    key: 'app',
  },
  {
    text: _l('工作表'),
    key: 'sheet',
  },
];

const idContrast = {
  app: 'appId',
  sheet: 'sheetId',
};

const SelectSheetWrap = styled.div`
  .title {
    margin: 24px 0 6px 0;
  }
`;

export default function SelectWorksheetDialog(props) {
  const { onClose, onOk, globalSheetInfo = {} } = props;
  const { appId: currentAppId, projectId, worksheetId } = globalSheetInfo;
  const [data, setData] = useSetState({ app: [], sheet: [] });
  const [ids, setIds] = useSetState({
    appId: currentAppId,
    sheetId: '',
    appName: '',
    ..._.pick(props, ['appId', 'sheetId', 'appName']),
  });
  const { appId, sheetId, appName = '' } = ids;
  const [loading, setLoading] = useSetState({ app: true, sheet: !!appId });
  const [loadErrors, setLoadErrors] = useSetState({ app: false, sheet: false });

  const isDelete = key => {
    const currentData = data[key] || [];
    return ids[idContrast[key]] && !_.find(currentData, da => da.value === ids[idContrast[key]]);
  };

  useEffect(() => {
    let active = true;
    appManagementAjax
      .getAppForManager({ projectId, type: 0 })
      .then(res => {
        if (!active) return;

        const getFormatApps = () => {
          const currentIndex = _.findIndex(res, item => item.appId === currentAppId);
          const appList =
            currentIndex > -1
              ? [res[currentIndex], ...res.slice(0, currentIndex), ...res.slice(currentIndex + 1)]
              : res;
          return appList.map(({ appName, appId }) =>
            appId === currentAppId
              ? { label: _l('%0  (本应用)', appName), value: appId }
              : { label: appName, value: appId },
          );
        };

        setData({
          app: getFormatApps(),
        });
      })
      .catch(() => {
        if (active) setLoadErrors({ app: true });
      })
      .finally(() => {
        if (active) setLoading({ app: false });
      });
    return () => {
      active = false;
    };
  }, [currentAppId, projectId, setData, setLoadErrors, setLoading]);

  useEffect(() => {
    if (!appId) return;
    let active = true;
    homeAppAjax
      .getWorksheetsByAppId({ appId, type: 0 })
      .then(res => {
        if (!active) return;

        setData({
          sheet: res.map(({ workSheetId: value, workSheetName: label }) =>
            value === worksheetId ? { label: _l('%0  (本表)', label), value } : { label, value },
          ),
        });
      })
      .catch(() => {
        if (active) setLoadErrors({ sheet: true });
      })
      .finally(() => {
        if (active) setLoading({ sheet: false });
      });
    return () => {
      active = false;
    };
  }, [appId, setData, setLoadErrors, setLoading, worksheetId]);

  return (
    <Modal
      width={560}
      open={true}
      mask={{ closable: true }}
      keyboard
      title={<span className="Bold">{_l('选择工作表')}</span>}
      onCancel={onClose}
      okButtonProps={{
        disabled: !!(
          !sheetId ||
          loading.app ||
          loading.sheet ||
          loadErrors.app ||
          loadErrors.sheet ||
          isDelete('app') ||
          isDelete('sheet')
        ),
      }}
      onOk={() => {
        onOk({ sheetId, appId, appName });
        onClose();
      }}
    >
      <SelectSheetWrap>
        {getConfig().map(({ text, key, disabled, filter = item => item }) => (
          <div key={key}>
            <div className="title Bold">{text}</div>
            <Select
              className="w100"
              value={ids[idContrast[key]] || undefined}
              showPopupSearch
              optionFilterProp="label"
              listHeight={160}
              loading={loading[key]}
              labelRender={({ value }) => {
                const option = _.find(data[key], item => item.value === value);
                if (option) return option.label;

                if (loadErrors[key]) return _l('加载失败');

                if (loading[key]) {
                  const initialId = key === 'app' ? props.appId || currentAppId : props.sheetId;
                  const initialName = key === 'app' ? props.appName : props.sheetName;
                  return (value === initialId && initialName) || _l('加载中...');
                }

                return <span className="Red">{_l('%0已删除', text)}</span>;
              }}
              placeholder={
                isDelete(key) && !loading[key] ? (
                  <span className="Red">{_l('%0已删除', key === 'app' ? '应用' : '工作表')}</span>
                ) : (
                  _l('请选择')
                )
              }
              disabled={disabled || loading[key]}
              options={_.filter(data[key], filter)}
              onChange={value => {
                if (key === 'app') {
                  setData({ sheet: [] });
                  setLoading({ sheet: true });
                  setLoadErrors({ sheet: false });
                  setIds({
                    appId: value,
                    sheetId: '',
                    appName: _.get(
                      _.find(data.app || [], da => da.value === value),
                      'label',
                    ),
                  });
                } else {
                  setIds({ [idContrast[key]]: value });
                }
              }}
            />
          </div>
        ))}
      </SelectSheetWrap>
    </Modal>
  );
}
