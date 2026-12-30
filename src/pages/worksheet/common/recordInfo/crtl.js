import _, { isEmpty } from 'lodash';
import publicWorksheetApi from 'src/api/publicWorksheet';
import worksheetAjax from 'src/api/worksheet';
import { getRowDetail } from 'worksheet/api';
import { exportSheet } from 'worksheet/components/ChildTable/redux/actions';
import { getRuleErrorInfo } from 'src/components/Form/core/formUtils';
import { formatControlToServer } from 'src/components/Form/core/utils';
import { getCustomWidgetUri } from 'src/pages/worksheet/constants/common';
import { isPublicLink } from 'src/utils/platform/runtime/shareState';
import { postWithToken } from 'src/utils/services/request/authenticated';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';
import { replaceBtnsTranslateInfo, replaceRulesTranslateInfo } from 'src/utils/services/translation/app';
import { getRecordLandUrl, handleRecordError } from 'src/utils/services/worksheet/record';

export function getWorksheetInfo(...args) {
  return worksheetAjax.getWorksheetInfo(...args);
}

export function loadRecord({
  appId,
  viewId,
  worksheetId,
  relationWorksheetId,
  recordId,
  getType = 1,
  instanceId,
  workId,
  getRules,
  controls,
  discussId,
  relationMaster,
}) {
  return new Promise((resolve, reject) => {
    let apiargs = {
      worksheetId,
      rowId: recordId,
      getType,
      appId,
      viewId,
      relationWorksheetId,
      checkView: !!viewId,
      langType: window.shareState.shareId ? getCurrentLangCode() : undefined,
    };

    if (instanceId && workId) {
      apiargs.getType = 9;
      apiargs.instanceId = instanceId;
      apiargs.workId = workId;
    }

    if (_.get(window, 'shareState.isPublicWorkflowRecord') && _.get(window, 'shareState.shareId')) {
      apiargs.shareId = _.get(window, 'shareState.shareId');
    }

    if (discussId) {
      apiargs.discussId = discussId;
    }

    // 从关联表格打开的记录：带上关联表格所在主记录（含其审批 instanceId/workId），供后端按主记录校验权限
    if (relationMaster) {
      Object.assign(apiargs, relationMaster);
    }

    let promise;

    if (!getRules) {
      promise = Promise.all([(promise = getRowDetail(apiargs, controls))]);
    } else {
      promise = Promise.all([
        getRowDetail(apiargs, controls),
        worksheetAjax.getControlRules({
          worksheetId,
          type: 1, // 1字段显隐
          instanceId,
          workId,
        }),
      ]);
    }

    promise
      .then(async ([row, rules]) => {
        if (row.resultCode === 1 || row.resultCode === 71) {
          if (row.roleType !== 0) {
            row.resultCode = 1;
          }

          let record = rules ? { ...row, rules: replaceRulesTranslateInfo(appId, worksheetId, rules) } : row;

          if (instanceId && workId && row.roleType === 0 && !isPublicLink()) {
            // 审批接口的 roleType 不代表实际工作表权限，仅补充表名显隐依据，不改写记录操作权限。
            let hasWorksheetAccess = false;

            try {
              const worksheetInfo = await worksheetAjax.getWorksheetInfo(
                { worksheetId, getTemplate: false, getViews: false, resultType: 3 },
                { silent: true },
              );
              hasWorksheetAccess =
                worksheetInfo?.resultCode === 1 &&
                typeof worksheetInfo.roleType === 'number' &&
                worksheetInfo.roleType > 0;
            } catch {
              // 权限查询失败时保持隐藏，不能影响审批记录本身的加载。
            }

            record = { ...record, hasWorksheetAccess };
          }

          resolve(record);
        } else {
          reject(row);
        }
      })
      .catch(reject);
  });
}

export function updateRecord(
  {
    appId,
    viewId,
    getType,
    worksheetId,
    recordId,
    projectId,
    instanceId,
    workId,
    relationMaster,
    rowIds,
    data,
    updateControlIds,
    updateType,
    isDraft,
    triggerUniqueError,
    updateSuccess,
    allowEmptySubmit,
    setSubListUniqueError = () => {},
    setRuleError = () => {},
    setServiceError = () => {},
    alertLockError = () => {},
  },
  callback = () => {},
) {
  const handleCallback = (...args) => {
    try {
      callback(...args);
    } catch (err) {
      console.error(err);
    }
  };

  // 有些只读控件不在updateControlIds范围内，也需要传给后端做业务规则校验
  const updatedControls = isEmpty(updateControlIds)
    ? []
    : data
        .filter(
          control =>
            (updateControlIds.indexOf(control.controlId) > -1 && control.type !== 30) || _.includes([31], control.type),
        )
        .map(control => formatControlToServer(control));
  let apiargs = {
    appId,
    viewId,
    getType,
    worksheetId,
    rowId: recordId,
    rowIds,
    newOldControl: updatedControls,
    projectID: projectId,
    pushUniqueId: md.global.Config.pushUniqueId,
    ...(updateType ? { updateType } : {}),
  };

  if (instanceId && workId) {
    apiargs.getType = 9;
    apiargs.instanceId = instanceId;
    apiargs.workId = workId;
  }

  // 从关联表格打开的记录：带上关联表格所在主记录（含其审批 instanceId/workId），供后端按主记录校验权限
  if (relationMaster) {
    Object.assign(apiargs, relationMaster);
  }

  if (isDraft) {
    apiargs.rowStatus = 21;
  }

  const isPublicForm = _.get(window, 'shareState.isPublicForm') && window.shareState.shareId;

  if (isPublicForm) {
    apiargs = {
      rowId: recordId,
      newOldControl: updatedControls,
    };
  }

  // 处理工作流的暂存直接点击的情况
  if (!updatedControls.length && !allowEmptySubmit) {
    if (!(instanceId && workId)) {
      alert(_l('没有需要保存的字段'), 2);
    }

    handleCallback('empty');
    return;
  }

  (isPublicForm ? publicWorksheetApi : worksheetAjax)
    .updateWorksheetRow(apiargs)
    .then(res => {
      if (res && res.data) {
        handleCallback(null, res.data, res.requestLogId);
        if (typeof updateSuccess === 'function') {
          updateSuccess(
            [recordId],
            _.assign({}, ...updatedControls.map(control => ({ [control.controlId]: res.data[control.controlId] }))),
            res.data,
          );
        }
      } else {
        if (res.resultCode === 6) {
          const lockText = updateType === 41 ? _l('锁定') : _l('解锁');
          alert(_l('记录已%0，请勿重复操作', lockText), 3);
        } else if (res.resultCode === 11) {
          triggerUniqueError(res.badData);
        } else if (res.resultCode === 22) {
          setSubListUniqueError(res.badData);
        } else if (res.resultCode === 31) {
          setServiceError(res.badData);
        } else if (res.resultCode === 32) {
          setRuleError(res.badData);
        } else if (res.resultCode === 72) {
          alertLockError();
        } else {
          handleRecordError(res.resultCode);
        }

        handleCallback(true);
      }
    })
    .catch(err => {
      console.error(err);
      handleCallback(err);
      alertIfNotUnauthorized(err, _l('保存失败，请稍后重试'), 2);
    });
}

export function handleSubmitDraft(
  {
    worksheetId,
    viewId,
    appId,
    recordId,
    formData = [],
    rules = [],
    triggerUniqueError = () => {},
    setSubListUniqueError = () => {},
    handleRecordError = () => {},
    setRuleError = () => {},
    alertLockError = () => {},
    onSubmitEnd = () => {},
    onSubmitSuccess = () => {},
    setServiceError = () => {},
  },
  callback = () => {},
) {
  const handleCallback = (...args) => {
    try {
      callback(...args);
    } catch (err) {
      console.error(err);
    }
  };

  // 草稿提交仅传业务规则相关字段
  const receiveControlsIds = rules.reduce((controlIds, item) => {
    const { filters = [], ruleItems = [] } = item;
    let ids = [];

    if (!_.isEmpty(filters)) {
      filters.forEach(it => {
        controlIds = controlIds.concat((it.groupFilters || []).map(v => v.controlId)).concat(it.controlId);
        if (it.groupFilters && it.groupFilters.length > 0) {
          it.groupFilters.forEach(v => {
            controlIds = controlIds.concat(v.controlId);
            if (v.dynamicSource && v.dynamicSource.length > 0) {
              const cids = v.dynamicSource.reduce((ids, s) => ids.concat(s.cid), []);
              controlIds = controlIds.concat(cids);
            }
          });
        }
      });
    }

    if (!_.isEmpty(ruleItems)) {
      ruleItems.forEach(it => {
        controlIds = controlIds.concat(it.controls.map(it => it.controlId));
      });
    }

    return controlIds.concat(ids);
  }, []);

  const receiveControls = formData
    .filter(item => !_.includes([30, 31, 32, 51], item.type) && _.includes(receiveControlsIds, item.controlId))
    .map(c => formatControlToServer(c, { isNewRecord: true, isDraft: true }));

  const args = {
    worksheetId,
    receiveControls,
    viewId,
    appId,
    pushUniqueId: md.global.Config.pushUniqueId,
    rowStatus: 22,
    draftRowId: recordId,
  };
  worksheetAjax
    .saveDraftRow(args)
    .then(res => {
      if (res.resultCode === 1) {
        if (!res.data) {
          alert(_l('记录添加成功'));
          onSubmitEnd();
          return;
        }

        onSubmitSuccess(res.data);
        onSubmitEnd();
      } else {
        if (res.resultCode === 11) {
          triggerUniqueError(res.badData);
        } else if (res.resultCode === 22) {
          setSubListUniqueError(res.badData);
        } else if (res.resultCode === 31) {
          setServiceError(res.badData);
        } else if (res.resultCode === 32) {
          setRuleError(res.badData);
        } else if (res.resultCode === 72) {
          alertLockError();
        } else {
          handleRecordError(res.resultCode);
        }

        handleCallback(true);
      }
    })
    .catch(err => {
      console.error(err);
      handleCallback(err);
      alertIfNotUnauthorized(err, _l('提交失败，请稍后重试'), 2);
    });
}

export function updateRecordControl({ appId, viewId, worksheetId, recordId, cell, rules, cells = [], relationMaster }) {
  return new Promise((resolve, reject) => {
    if (_.isEmpty(cells) && cell) {
      cells = [cell];
    }

    worksheetAjax
      .updateWorksheetRow({
        appId,
        viewId,
        worksheetId: worksheetId,
        rowId: recordId,
        newOldControl: cells,
        ...relationMaster,
      })
      .then(data => {
        if (!data.data) {
          if (data.resultCode === 32) {
            const errorResult = getRuleErrorInfo(rules, data.badData);

            if (_.get(errorResult, '0.errorInfo.0')) {
              alert(_l('编辑失败，%0', _.get(errorResult, '0.errorInfo.0.errorMessage')), 2);
            }

            reject();
            return;
          }

          handleRecordError(data.resultCode, cell);
          reject();
        } else {
          resolve(data.data);
        }
      });
  });
}

export function deleteRecord({ worksheetId, recordIds, recordId, viewId, appId, deleteType, relationMaster }) {
  return new Promise((resolve, reject) => {
    worksheetAjax
      .deleteWorksheetRows({
        worksheetId,
        rowIds: recordIds || [recordId],
        viewId,
        appId,
        deleteType: deleteType === 21 ? deleteType : undefined,
        ...relationMaster,
      })
      .then(data => {
        if (data.isSuccess) {
          resolve();
        } else {
          reject();
        }
      })
      .catch(reject);
  });
}

export class RecordApi {
  constructor({ appId, worksheetId, viewId, recordId }) {
    this.baseArgs = {
      appId,
      worksheetId,
      viewId: viewId === 'null' ? '' : viewId,
      rowId: recordId,
      btnType: -1,
    };
  }

  getWorksheetBtns(options) {
    return new Promise((resolve, reject) => {
      worksheetAjax
        .getWorksheetBtns(_.assign({}, this.baseArgs, options))
        .then(data => {
          resolve(replaceBtnsTranslateInfo(this.baseArgs.appId, data));
        })
        .catch(err => {
          reject(err);
        });
    });
  }
}

export function updateRelateRecords({
  appId,
  viewId,
  recordId,
  worksheetId,
  instanceId,
  workId,
  controlId,
  isAdd,
  recordIds,
  updateType,
}) {
  return new Promise((resolve, reject) => {
    const args = {
      worksheetId,
      appId,
      viewId,
      rowId: recordId,
      controlId,
      isAdd,
      rowIds: recordIds,
      updateType: updateType === 21 ? updateType : undefined,
    };

    if (instanceId && workId) {
      args.instanceId = instanceId;
      args.workId = workId;
    }

    worksheetAjax
      .updateRowRelationRows(args)
      .then(data => {
        if (data.isSuccess) {
          resolve();
        } else {
          reject();
        }
      })
      .catch(reject);
  });
}

export function isOwner(ownerAccount, formdata) {
  let accountsOfOwner = [];
  let isSettingOwner = false;

  if (ownerAccount && ownerAccount.accountId === md.global.Account.accountId) {
    return true;
  }

  try {
    accountsOfOwner = formdata
      .filter(c => c.type === 26 && c.userPermission === 2)
      .map(u => JSON.parse(u.value))
      .filter(c => c && c.length);
  } catch (err) {
    console.log(err);
  }

  accountsOfOwner.forEach(accounts => {
    accounts.forEach(account => {
      if (account.accountId === md.global.Account.accountId) {
        isSettingOwner = true;
      }
    });
  });
  return isSettingOwner;
}

export function updateRecordOwner({ worksheetId, recordId, accountId, relationMaster }) {
  return new Promise((resolve, reject) => {
    worksheetAjax
      .updateWorksheetRow({
        worksheetId,
        rowId: recordId,
        getType: 3,
        newOldControl: [{ controlId: 'ownerid', type: 26, value: accountId }],
        ...relationMaster,
      })
      .then(res => {
        if (res && res.data) {
          const account = JSON.parse(res.data.ownerid)[0];
          resolve({
            account,
            record: res.data,
          });
        } else {
          reject(res);
        }
      })
      .catch(reject);
  });
}

export async function handleOpenInNew({ appId, worksheetId, viewId, recordId }) {
  const url = await getRecordLandUrl({ appId, worksheetId, viewId, recordId });
  window.open(url);
}

export function handleCustomWidget(worksheetId) {
  getWorksheetInfo({ worksheetId }).then(({ name, templateId, projectId, appId, groupId }) => {
    getCustomWidgetUri({
      sourceName: name,
      templateId,
      sourceId: worksheetId,
      projectId,
      appconfig: {
        appId,
        appSectionId: groupId,
      },
    });
  });
}

export async function exportRelateRecordRecords({
  appId,
  worksheetId,
  viewId,
  projectId,
  exportControlsId,
  downLoadUrl,
  rowIds,
  rowId,
  controlId,
  fileName,
  filterControls,
  onDownload,
} = {}) {
  if (typeof rowIds !== 'undefined') {
    const args = {
      worksheetId,
      appId,
      viewId,
      projectId,
      exportControlsId,
      rowIds,
    };

    return postWithToken(`${downLoadUrl}/ExportExcel/Export`, { worksheetId, viewId, tokenType: 8 }, args, {
      responseType: 'blob',
    });
  } else {
    return exportSheet({ worksheetId, rowId, controlId, fileName, filterControls, onDownload })();
  }
}

// 更新记录锁定状态
export function updateRecordLockStatus(args, callback) {
  updateRecord(
    {
      ...args,
      allowEmptySubmit: true,
      data: [],
    },
    callback,
  );
}
