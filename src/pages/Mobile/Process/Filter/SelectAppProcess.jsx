import React, { useEffect, useState } from 'react';
import cx from 'classnames';
import _ from 'lodash';
import styled from 'styled-components';
import { Icon, LoadDiv, SvgIcon } from 'ming-ui';
import instanceVersionApi from 'src/pages/workflow/api/instanceVersion';
import { SidebarWrap } from './styled';

const Wrap = styled.div`
  .appIcon {
    width: 28px;
    height: 28px;
    justify-content: center;
    border-radius: 4px;
  }
`;

const SelectApp = props => {
  const { app = {}, onChange, list, onClose } = props;
  const selectAppId = app.id;
  return (
    <SidebarWrap className="flexColumn">
      <div className="flexRow alignItemsCenter">
        <div className="flexRow alignItemsCenter flex">
          <Icon icon="backspace" className="textTertiary Font20 mRight10" onClick={onClose} />
          <div className="textTertiary Font13 flex ellipsis">{_l('应用')}</div>
        </div>
        <Icon icon="close" className="textTertiary close" onClick={onClose} />
      </div>
      <div className="flex overflowY mTop10">
        {list.map(item => {
          const { app } = item;
          return (
            <div
              key={app.id}
              className="appItem flexRow alignItemsCenter pTop10 pBottom10"
              onClick={() => {
                onChange(item);
                onClose();
              }}
            >
              <div
                className="appIcon flexRow alignItemsCenter justifyContentCenter"
                style={{ backgroundColor: app.iconColor }}
              >
                <SvgIcon url={app.iconUrl} fill="#fff" size={20} />
              </div>
              <div className="flex mLeft10 mRight10 ellipsis Font15">{app.name}</div>
              {selectAppId === app.id && <Icon icon="done" className="colorPrimary Font18 mRight8" />}
              <div className="textSecondary">{item.count}</div>
            </div>
          );
        })}
      </div>
    </SidebarWrap>
  );
};

const Process = props => {
  const { processId, app, processes, onChange, onClose } = props;
  return (
    <SidebarWrap className="flexColumn">
      <div className="flexRow alignItemsCenter">
        <div className="flexRow alignItemsCenter flex">
          <Icon icon="backspace" className="textTertiary Font20 mRight10" onClick={onClose} />
          <div className="textTertiary Font13 flex ellipsis">{app.name}</div>
        </div>
        <Icon icon="close" className="textTertiary close" onClick={onClose} />
      </div>
      <div className="flex overflowY mTop10">
        {processes.map(item => (
          <div
            key={item.id}
            className="flexRow alignItemsCenter pTop10 pBottom10"
            onClick={() => {
              if (processId === item.id) {
                onChange({
                  processId: undefined,
                });
              } else {
                onChange({
                  apkId: app.id,
                  processId: item.id,
                });
              }

              onClose();
            }}
          >
            <div className="flex mRight10 ellipsis">{item.name}</div>
            {processId === item.id && <Icon icon="done" className="colorPrimary Font18 mRight8" />}
            <div className="textSecondary">{item.count}</div>
          </div>
        ))}
      </div>
    </SidebarWrap>
  );
};

export default props => {
  const { visible, todoListFilterParam, requestAppId, apkId, processId, onChange } = props;
  const [loading, setLoading] = useState(true);
  const [appVisible, setAppVisible] = useState(false);
  const [processVisible, setProcessVisible] = useState(false);
  const [list, setList] = useState([]);
  const { type, complete } = todoListFilterParam;
  const currentSelectAppId = apkId || requestAppId;

  useEffect(() => {
    if (!visible) return;

    let active = true;
    const request = instanceVersionApi.getTodoListFilter({ type, complete });
    setLoading(true);
    request.then(
      data => {
        if (!active) return;

        setList(data);
        setLoading(false);
      },
      () => {
        if (!active) return;

        setList([]);
        setLoading(false);
      },
    );

    return () => {
      active = false;
      request.abort?.();
    };
  }, [visible, type, complete]);

  const selectAppInfo = _.find(list, { app: { id: currentSelectAppId } });
  const selectProcess = selectAppInfo ? _.find(selectAppInfo.processes, { id: processId }) || {} : {};

  return (
    <Wrap className="flexColumn mBottom20">
      <div className="Font14 bold mBottom10 flexRow alignItemsCenter">
        <div>{_l('应用/流程')}</div>
      </div>
      {loading ? (
        <LoadDiv size="middle" />
      ) : (
        <div>
          <div className="flexRow alignItemsCenter pBottom10" onClick={() => !requestAppId && setAppVisible(true)}>
            <div className={cx('flex Font14 bold', { textTertiary: !_.get(selectAppInfo, 'app.id') })}>
              {_l('应用')}
            </div>
            <div className="flexRow alignItemsCenter flex justifyContentRight">
              <div className="colorPrimary ellipsis">{_.get(selectAppInfo, 'app.name')}</div>
              {!requestAppId && <Icon icon="arrow-right-border" className="Font18 textPlaceholder" />}
            </div>
          </div>
          {appVisible && (
            <SelectApp
              app={selectAppInfo ? selectAppInfo.app : {}}
              onChange={item => {
                const { app } = item;
                onChange({ apkId: app.id, processId: undefined });
              }}
              list={list}
              onClose={() => setAppVisible(false)}
            />
          )}
          {selectAppInfo && (
            <div className="flexRow alignItemsCenter pTop10 pBottom10" onClick={() => setProcessVisible(true)}>
              <div className={cx('flex Font14 bold', { textTertiary: false })}>{_l('流程')}</div>
              <div className="flexRow alignItemsCenter flex justifyContentRight">
                <div className="colorPrimary ellipsis">{_.get(selectProcess, 'name')}</div>
                <Icon icon="arrow-right-border" className="Font18 textPlaceholder" />
              </div>
            </div>
          )}
          {processVisible && selectAppInfo && (
            <Process
              processId={processId}
              app={selectAppInfo.app}
              processes={selectAppInfo.processes}
              onChange={onChange}
              onClose={() => setProcessVisible(false)}
            />
          )}
        </div>
      )}
    </Wrap>
  );
};
