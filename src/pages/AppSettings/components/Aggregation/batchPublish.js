import _ from 'lodash';

export const MAX_BATCH_PUBLISH_COUNT = 10;

export const isBatchPublishable = item => {
  return Boolean(
    item?.aggTableId && item.aggTableTaskStatus === 1 && !item.isDelete && !_.some(item.datasources, 'isDelete'),
  );
};

export const toggleBatchPublishSelection = (selectedIds = [], item, maxCount = MAX_BATCH_PUBLISH_COUNT) => {
  if (!isBatchPublishable(item)) {
    return { selectedIds, isLimitExceeded: false };
  }

  if (_.includes(selectedIds, item.aggTableId)) {
    return {
      selectedIds: _.filter(selectedIds, id => id !== item.aggTableId),
      isLimitExceeded: false,
    };
  }

  if (_.size(selectedIds) >= maxCount) {
    return { selectedIds, isLimitExceeded: true };
  }

  return {
    selectedIds: _.concat(selectedIds, item.aggTableId),
    isLimitExceeded: false,
  };
};

export const selectBatchPublishableItems = (items = [], maxCount = MAX_BATCH_PUBLISH_COUNT) => {
  const publishableIds = _.map(_.filter(items, isBatchPublishable), 'aggTableId');

  return {
    selectedIds: _.take(publishableIds, maxCount),
    isLimitExceeded: _.size(publishableIds) > maxCount,
  };
};

export const summarizeBatchPublishTasks = (tasks = [], items = []) => {
  const itemsById = _.keyBy(items, 'aggTableId');
  const failedTasks = _.filter(tasks, task => task?.isSucceeded !== true);
  const failures = _.map(failedTasks, task => ({
    aggTableId: task?.aggTableId,
    name: _.get(itemsById, [task?.aggTableId, 'name'], ''),
    errorType: task?.errorType,
    errorMsgList: _.isArray(task?.errorMsgList) ? task.errorMsgList : [],
    errorNodeIds: _.isArray(task?.errorNodeIds) ? task.errorNodeIds : [],
  }));
  const totalCount = _.size(tasks);
  const failedCount = _.size(failures);

  return {
    totalCount,
    successCount: totalCount - failedCount,
    failedCount,
    failures,
  };
};

const hasCompleteBatchPublishResult = (tasks, selectedIds) => {
  if (!_.isArray(tasks) || _.size(tasks) !== _.size(selectedIds)) return false;

  return _.isEqual(_.sortBy(_.map(tasks, 'aggTableId')), _.sortBy(selectedIds));
};

export const getBatchPublishRequestError = error => {
  return error?.errorData?.msg || error?.errorMessage || '';
};

export const executeBatchPublish = async ({ batchPublishTask, projectId, appId, selectedIds, items }) => {
  try {
    const result = await batchPublishTask(
      { projectId, appId, aggTableIds: selectedIds },
      { isAggTable: true, silent: true },
    );
    const tasks = result?.batchPublishTasks;

    if (!hasCompleteBatchPublishResult(tasks, selectedIds)) {
      return { status: 'requestFailure', message: '' };
    }

    const summary = summarizeBatchPublishTasks(tasks, items);

    return {
      status: summary.failedCount > 0 ? 'partial' : 'success',
      summary,
    };
  } catch (error) {
    return {
      status: 'requestFailure',
      message: getBatchPublishRequestError(error),
    };
  }
};
