import { useEffect, useRef, useState } from 'react';
import _ from 'lodash';
import worksheetAjax from 'src/api/worksheet';
import { emitter } from 'src/utils/platform/browser/dom';

/**
 * 检查工作表行按钮状态的 hook
 * @param {string} worksheetId - 工作表 ID
 * @param {Array} rowIds - 行 ID 数组
 * @param {Array} btnIds - 按钮 ID 数组
 * @returns {Object} - { buttonsCheckStatus, loading }
 */
export default function useButtonStatusOfRows(worksheetId, rowIds = [], btnIds = []) {
  const [buttonsCheckStatus, setButtonsCheckStatus] = useState({});
  const [loading, setLoading] = useState(false);
  const latestRef = useRef({ worksheetId, rowIds, btnIds });

  useEffect(() => {
    latestRef.current = { worksheetId, rowIds, btnIds };
  }, [worksheetId, rowIds, btnIds]);

  useEffect(() => {
    if (!worksheetId || !rowIds.length || !btnIds.length || _.get(window, 'shareState.shareId')) {
      return;
    }

    setLoading(true);
    worksheetAjax
      .checkWorksheetRowsBtn({ worksheetId, rowIds, btnIds })
      .then(data => {
        const newStatus = {};
        data.forEach(item => {
          item.rowIds.forEach(rowId => {
            newStatus[`${rowId}-${item.btnId}`] = true;
          });
        });
        setButtonsCheckStatus(newStatus);
      })
      .finally(() => setLoading(false));
  }, [worksheetId, rowIds, btnIds]);

  // 自定义按钮触发的流程执行结束后，重取对应行的按钮执行条件。
  // 不写记录的流程（如界面推送）执行完行数据不变，不会触发上面的整体重取。
  useEffect(() => {
    const handleRecordWorkflowUpdate = ({ worksheetId: triggerWorksheetId, recordId, status } = {}) => {
      const { worksheetId: currentWorksheetId, rowIds: currentRowIds, btnIds: currentBtnIds } = latestRef.current;

      // status 1 为执行中，非终态不重取
      if (
        status === 1 ||
        triggerWorksheetId !== currentWorksheetId ||
        !currentBtnIds.length ||
        _.get(window, 'shareState.shareId')
      ) {
        return;
      }

      const targetRowIds = String(recordId || '')
        .split(',')
        .filter(id => id && _.includes(currentRowIds, id));

      if (!targetRowIds.length) return;

      worksheetAjax
        .checkWorksheetRowsBtn({ worksheetId: currentWorksheetId, rowIds: targetRowIds, btnIds: currentBtnIds })
        .then(data => {
          setButtonsCheckStatus(prevStatus => {
            const newStatus = _.omit(
              prevStatus,
              _.flatMap(targetRowIds, rowId => currentBtnIds.map(btnId => `${rowId}-${btnId}`)),
            );

            data.forEach(item => {
              item.rowIds.forEach(rowId => {
                if (_.includes(targetRowIds, rowId)) {
                  newStatus[`${rowId}-${item.btnId}`] = true;
                }
              });
            });
            return newStatus;
          });
        });
    };

    emitter.on('RECORD_WORKFLOW_UPDATE', handleRecordWorkflowUpdate);
    return () => emitter.off('RECORD_WORKFLOW_UPDATE', handleRecordWorkflowUpdate);
  }, []);

  return { buttonsCheckStatus, loading };
}
