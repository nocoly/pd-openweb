import React, { Fragment, useEffect, useRef, useState } from 'react';
import { useSetState } from 'react-use';
import HomeApiController from 'api/homeApp';
import cx from 'classnames';
import _ from 'lodash';
import moment from 'moment';
import styled from 'styled-components';
import { Icon, LoadDiv, ScrollView } from 'ming-ui';
import { Button, Dropdown, Flex, Modal, Tooltip } from 'ming-ui/antd-components';
import appManagementAjax from 'src/api/appManagement';
import SelectDBInstance from 'src/pages/AppHomepage/AppCenter/components/SelectDBInstance';
import { isSandboxEnvironment } from 'src/utils/domain/app/sandbox';
import { PERMISSION_ENUM } from 'src/utils/domain/security/permission';
import { VersionProductType } from 'src/utils/domain/shared/productFeatures';
import { APP_ROLE_TYPE } from 'src/utils/domain/worksheet/constants';
import { downloadFile } from 'src/utils/platform/browser/download';
import { dateConvertToUserZone } from 'src/utils/platform/runtime/timeZone';
import { getFeatureStatus } from 'src/utils/services/project';
import { formatProjectDate, formatProjectTimeSpan } from 'src/utils/services/projectDate';
import { checkPermission, FEATURE_PERMISSION, hasFeaturePermission } from 'src/utils/services/security/permission';
import EmptyStatus from '../../EmptyStatus';
import EditInput from './EditInput.jsx';
import RestoreAppDialog from './RestoreAppDialog';

const DANGER_BUTTON_PROPS = { danger: true };

function getDownloadDataTip({ containData, dataStatus }) {
  if (!containData) return '';
  if (dataStatus === 0) return _l('不支持下载老数据');
  if (dataStatus === 2) return _l('数据大于1GB，无法下载');
  return '';
}

function getBackupStatusText({ expired, status, expiredSoon }) {
  if (expired) return _l('已过期');

  switch (status) {
    case 1:
      return _l('排队中...');
    case 2:
      return _l('备份中...');
    case 10:
      return _l('失败');
    default:
      return expiredSoon ? _l('即将过期') : _l('完成');
  }
}

const ListWrap = styled.div`
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  .name,
  .backupType,
  .backupTime,
  .operator,
  .size,
  .status,
  .action {
    padding-left: 10px;
  }
  .backupType,
  .operator,
  .status {
    flex: 0 0 108px;
  }
  .size {
    flex: 0 0 146px;
  }
  .action {
    flex: 0 0 180px;
  }
  .backupTime {
    flex: 0 0 168px;
  }
  .header,
  .row {
    border-bottom: 1px solid var(--color-border-primary);
    > div {
      box-sizing: border-box;
      min-width: 0;
    }
    > .name,
    > .backupFileName {
      flex: 1 1 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    > .backupType,
    > .backupTime,
    > .operator,
    > .size,
    > .status {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    > .action {
      white-space: nowrap;
    }
    .icon-edit {
      display: none !important;
    }
    .order {
      flex: 0 0 auto;
      transform: scale(0.8);
      margin-left: 4px;
      .icon-arrow-down {
        margin-top: -4px;
      }
    }
  }
  .expiredHeader {
    min-height: 48px;
    margin-block-start: 16px;
    padding-inline: 4px 10px;
  }
  .header {
    height: 40px;
    flex-shrink: 0;
  }
  .row {
    height: 60px;
    &:hover {
      background: var(--color-background-secondary);
      .icon-edit {
        display: inline-block !important;
      }
    }
    .warningColor {
      color: var(--color-warning);
    }
  }
`;

export default function BackupFiles(props) {
  const [confirmModal, modalContextHolder] = Modal.useModal();
  const [showExpired, setShowExpired] = useState(false);
  const [clearingExpired, setClearingExpired] = useState(false);
  const clearExpiredRequest = useRef(null);
  const {
    appId,
    projectId,
    readonly,
    currentValid,
    validLimit,
    permissionType,
    backupInfo = {},
    getList = () => {},
    data,
  } = props;
  const { sourceType } = data;
  const [
    {
      isLoading,
      hasError,
      fileList,
      pageIndex,
      total,
      expiredTotal,
      orderType,
      actCurrentFileInfo,
      restoreAppVisible,
      token,
      DBInstancesDialog,
      dataDBInstances,
      restoreItem,
    },
    setData,
  ] = useSetState({
    isLoading: true,
    hasError: false,
    fileList: [],
    pageIndex: 1,
    total: 0,
    expiredTotal: 0,
    orderType: 0,
    actCurrentFileInfo: backupInfo.actCurrentFileInfo,
    restoreAppVisible: backupInfo.restoreAppVisible || false,
    token: backupInfo.token,
    DBInstancesDialog: backupInfo.DBInstancesDialog || false,
    dataDBInstances: backupInfo.dataDBInstances || [],
    restoreItem: backupInfo.restoreItem,
    dbInstanceId: undefined,
  });

  useEffect(() => {
    setData(backupInfo);
  }, [backupInfo, setData]);

  // 获取token
  const getToken = () => {
    appManagementAjax.getApps({ appIds: [appId] }).then(({ token }) => {
      setData({ token });
    });
  };

  // 还原应用
  const restoreApp = item => {
    getToken();
    HomeApiController.getApp({
      appId,
    }).then(res => {
      setData({ appDetail: res });
    });
    setData({
      actCurrentFileInfo: item,
      restoreAppVisible: true,
    });
  };

  const onRestore = (it, dbInstanceId) => {
    const item = it || restoreItem;

    let params = {
      projectId,
      appId,
      id: item.id,
      autoEndMaintain: false,
      backupCurrentVersion: false,
      isRestoreNew: true,
      dbInstanceId,
    };
    appManagementAjax.restore(params).then(res => {
      if (res) {
        getList({ pageIndex: 1 });
      } else {
        alert(_l('还原失败'), 2);
      }
    });
  };

  // 还原为新应用
  const restoreNewApp = item => {
    confirmModal.confirm({
      width: 500,
      title: _l('还原为新应用'),
      content: (
        <Fragment>
          <div className="mBottom10">{_l('确定将备份文件“%0”还原为一个新的应用吗？', item.backupFileName)}</div>
          <div className="Red">{_l('注意：还原为新应用并不会还原数据')}</div>
        </Fragment>
      ),
      onOk: () => {
        const hasDataBase =
          getFeatureStatus(projectId, VersionProductType.dataBase) === '1' &&
          (!window.platformENV.isPlatform || window.platformENV.isHap);
        const hasAppResourceAuth = checkPermission(projectId, PERMISSION_ENUM.APP_RESOURCE_SERVICE);

        if (hasDataBase && hasAppResourceAuth) {
          HomeApiController.getMyDbInstances({
            projectId,
          }).then(res => {
            const list = res.map(l => {
              return {
                label: l.name,
                value: l.id,
              };
            });

            if (res && res.length) {
              setData({
                dataDBInstances: [{ label: _l('系统默认数据库'), value: '' }].concat(list),
                DBInstancesDialog: true,
                restoreItem: item,
              });
            } else {
              onRestore(item);
            }
          });
          return;
        }

        onRestore(item);
      },
    });
  };

  // 下载备份（应用）
  const downloadBackup = item => {
    window.open(
      downloadFile(
        `${md.global.Config.AjaxApiUrl}Download/DownloadBackupFile?id=${item.id}&projectId=${projectId}&appId=${appId}`,
      ),
    );
  };

  // 下载备份（数据）
  const downloadData = item => {
    const { dataStatus, id } = item;
    if (dataStatus !== 1) return;

    window.open(
      downloadFile(
        `${md.global.Config.AjaxApiUrl}Download/DownloadBackupDataFile?id=${id}&projectId=${projectId}&appId=${appId}`,
      ),
    );
  };

  // 删除备份
  const deleteBackup = item => {
    confirmModal.confirm({
      className: 'deleteBackupDialog',
      title: <span className="textError">{_l('删除备份')}</span>,
      content: _l('确定将备份文件“%0”删除吗？', item.backupFileName),
      okButtonProps: DANGER_BUTTON_PROPS,
      onOk: () => {
        appManagementAjax
          .deleteBackupFile({
            id: item.id,
            projectId,
            appId,
            fileName: item.backupFileName,
          })
          .then(res => {
            if (res) {
              alert(_l('删除成功'));
              getList({
                pageIndex: 1,
              });
            } else {
              alert(_l('删除失败'), 2);
            }
          });
      },
    });
  };

  const clearExpiredBackups = () => {
    if (readonly || clearingExpired) return;
    confirmModal.confirm({
      title: _l('确认清空过期记录'),
      okText: _l('确认'),
      cancelText: _l('取消'),
      onOk: () => {
        if (clearExpiredRequest.current) return clearExpiredRequest.current;
        setClearingExpired(true);
        clearExpiredRequest.current = window
          .mdyAPI('AppManagement', 'DeleteExpiredBackupFiles', { projectId, appId })
          .then(() => {
            alert(_l('清空成功'));
            return getList({ pageIndex: 1, orderType });
          })
          .finally(() => {
            clearExpiredRequest.current = null;
            setClearingExpired(false);
          });
        return clearExpiredRequest.current;
      },
    });
  };

  // 下拉加载分页
  const onScrollEnd = () => {
    if (!isLoading && fileList.length < total) {
      getList({ pageIndex: pageIndex + 1, orderType });
    }
  };

  const updateFileList = obj => {
    let temp = fileList.map(item => {
      if (item.id === obj.id) {
        return obj;
      }

      return item;
    });
    setData({ fileList: temp });
  };

  const renderBackupFile = item => {
    const { id, operator = {}, operationDateTime, status, containData, usage, dataStatus } = item;

    const size =
      usage / Math.pow(1024, 2) >= 1024
        ? (usage / Math.pow(1024, 3)).toFixed(2) + 'GB'
        : (usage / Math.pow(1024, 2)).toFixed(2) + 'MB';

    const expired = item.isExpired === true;
    const canDownloadBackup =
      !expired && permissionType !== APP_ROLE_TYPE.DEVELOPERS_ROLE && status === 0 && sourceType !== 60;
    const expiredSoon =
      !expired && !!item.expireTime && moment(item.expireTime).subtract(10, 'days').isBefore(moment());

    return (
      <div key={id} className="row flexRow alignItemsCenter">
        <div className="backupFileName pLeft10 flex ellipsis">
          <EditInput actCurrentFileInfo={item} projectId={projectId} appId={appId} updateFileList={updateFileList} />
        </div>
        <div className="backupType">{containData ? _l('应用、数据') : _l('应用')}</div>
        <div className="backupTime">{formatProjectTimeSpan(dateConvertToUserZone(operationDateTime), projectId)}</div>
        <div className="size">{containData ? size : '-'}</div>
        <div className="operator ellipsis">
          {operator.accountId === 'user-system' ? _l('系统定期') : operator.fullname}
        </div>
        <div
          className={cx('status', {
            colorPrimary: _.includes([1, 2], status),
            textSecondary: expired,
            warningColor: expiredSoon && status === 0,
          })}
        >
          {getBackupStatusText({ expired, status, expiredSoon })}

          {(expired || expiredSoon) && item.expireTime && (
            <Tooltip
              title={_l(
                '过期时间：%0',
                formatProjectDate(dateConvertToUserZone(item.expireTime), projectId, 'HH:mm:ss'),
              )}
            >
              <Icon icon="info_outline" className="textDisabled mLeft4" />
            </Tooltip>
          )}
        </div>
        {_.includes([0, 10], status) ? (
          <div className="action">
            <div className="pRight10 TxtRight">
              {!readonly && !expired && status === 0 && (
                <Button
                  className="mRight20"
                  color="default"
                  variant="link"
                  size="small"
                  onClick={() => restoreApp(item)}
                >
                  {_l('还原')}
                </Button>
              )}
              {canDownloadBackup && (
                <Dropdown
                  trigger={['click']}
                  placement="bottomRight"
                  menu={{
                    items: [
                      {
                        key: 'downloadBackup',
                        label: _l('下载应用'),
                        onClick: () => downloadBackup(item),
                      },
                      containData && dataStatus === 1
                        ? {
                            key: 'downloadData',
                            label: _l('下载数据'),
                            onClick: () => downloadData(item),
                          }
                        : {
                            key: 'downloadData',
                            disabled: true,
                            label: (
                              <Tooltip title={getDownloadDataTip({ containData, dataStatus })}>
                                <span>{_l('下载数据')}</span>
                              </Tooltip>
                            ),
                          },
                    ],
                  }}
                >
                  <Button className="mRight20" color="default" variant="link" size="small">
                    {_l('下载')}
                  </Button>
                </Dropdown>
              )}
              {!readonly && (
                <Dropdown
                  trigger={['click']}
                  placement="bottomRight"
                  menu={{
                    items: [
                      canDownloadBackup &&
                        !isSandboxEnvironment() &&
                        canCreateApp && {
                          key: 'restoreNewApp',
                          label: _l('还原为新应用'),
                          onClick: () => restoreNewApp(item),
                        },
                      {
                        key: 'delete',
                        danger: true,
                        label: _l('删除'),
                        onClick: () => deleteBackup(item),
                      },
                    ].filter(Boolean),
                  }}
                >
                  <Button color="default" variant="text" size="small" icon={<Icon icon="more_horiz" />} />
                </Dropdown>
              )}
            </div>
          </div>
        ) : (
          <div className="action"></div>
        )}
      </div>
    );
  };

  const canCreateApp = hasFeaturePermission(projectId, FEATURE_PERMISSION.CREATE_APP);

  const [expiredFiles, activeFiles] = _.partition(fileList, item => item.isExpired === true);
  const hasExpired = expiredTotal > 0 || expiredFiles.length > 0;

  return (
    <Fragment>
      {modalContextHolder}
      {hasError && !isLoading ? (
        <Flex className="flex" vertical align="center" justify="center" gap={12}>
          <span className="textTertiary">{_l('加载失败，请重试')}</span>
          <Button onClick={() => getList({ pageIndex: 1, orderType })}>{_l('重新加载')}</Button>
        </Flex>
      ) : _.isEmpty(fileList) && !hasExpired && !isLoading ? (
        <EmptyStatus
          icon="cloud_sync"
          radiusSize={130}
          iconClassName="Font50"
          emptyTxt={_l('暂无备份文件')}
          emptyTxtClassName="textTertiary Font17 mTop20"
        />
      ) : (
        <ListWrap>
          <div className="header textTertiary flexRow alignItemsCenter">
            <div className="name flex">{_l('备份文件名称')}</div>
            <div className="backupType">{_l('备份类型')}</div>
            <div className="backupTime flexRow alignItemsCenter">
              {_l('备份时间')}
              <div
                className="flexColumn order Hand"
                onClick={() => {
                  setData({ orderType: orderType === 0 ? 1 : 0 });
                  getList({ pageIndex: 1, orderType: orderType === 0 ? 1 : 0 });
                }}
              >
                <Icon icon="arrow-up" className={cx({ colorPrimary: orderType === 1 })} />
                <Icon icon="arrow-down" className={cx({ colorPrimary: orderType === 0 })} />
              </div>
            </div>
            <div className="size flexRow alignItemsCenter">
              {_l('数据文件大小')}
              <div
                className="flexColumn order Hand"
                onClick={() => {
                  setData({ orderType: orderType === 2 ? 3 : 2 });
                  getList({ pageIndex: 1, orderType: orderType === 2 ? 3 : 2 });
                }}
              >
                <Icon icon="arrow-up" className={cx({ colorPrimary: orderType === 3 })} />
                <Icon icon="arrow-down" className={cx({ colorPrimary: orderType === 2 })} />
              </div>
            </div>
            <div className="operator">{_l('操作人')}</div>
            <div className="status">{_l('备份状态')}</div>
            <div className="action"></div>
          </div>
          {isLoading && pageIndex === 1 ? (
            <LoadDiv className="mTop25" />
          ) : (
            <ScrollView className="flex" onScrollEnd={onScrollEnd}>
              {activeFiles.map(renderBackupFile)}
              {hasExpired && (
                <Flex className="expiredHeader" justify="space-between" align="center">
                  <Button
                    color="default"
                    variant="text"
                    size="small"
                    aria-expanded={showExpired}
                    onClick={() => setShowExpired(!showExpired)}
                  >
                    <Flex align="center" gap={4}>
                      {_l('已过期')}
                      <Icon icon={showExpired ? 'arrow-down-border' : 'arrow-left-border'} />
                    </Flex>
                  </Button>
                  {showExpired && !readonly && (
                    <Button
                      color="primary"
                      variant="link"
                      size="small"
                      loading={clearingExpired}
                      disabled={isLoading}
                      onClick={clearExpiredBackups}
                    >
                      {_l('清空过期记录')}
                    </Button>
                  )}
                </Flex>
              )}
              {showExpired && expiredFiles.map(renderBackupFile)}
              {!isLoading && fileList.length < total && (
                <Flex justify="center">
                  <Button color="primary" variant="link" onClick={onScrollEnd}>
                    {_l('加载更多')}
                  </Button>
                </Flex>
              )}
              {isLoading && pageIndex > 1 && <LoadDiv className="mTop15" />}
            </ScrollView>
          )}
        </ListWrap>
      )}
      <RestoreAppDialog
        visible={restoreAppVisible}
        actCurrentFileInfo={actCurrentFileInfo}
        projectId={projectId}
        appId={appId}
        token={token}
        changeRestoreAppVisible={() => setData({ restoreAppVisible: false })}
        getList={getList}
        getBackupCount={props.getBackupCount}
        currentValid={currentValid}
        validLimit={validLimit}
      />
      <SelectDBInstance
        visible={DBInstancesDialog}
        options={dataDBInstances}
        onOk={id => onRestore(undefined, id)}
        onCancel={() => setData({ DBInstancesDialog: false, restoreItem: undefined })}
      />
    </Fragment>
  );
}
