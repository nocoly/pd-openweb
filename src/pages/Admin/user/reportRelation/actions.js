import _ from 'lodash';
import StructureController from 'src/api/structure';
import { getCurrentProject } from 'src/utils/services/project';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';

const COMPANY_FAKE_ACCOUNTID = '';

// 打开关闭节点折叠
export const OPEN_COLLAPSE = 'OPEN_COLLAPSE';
export const CLOSE_COLLAPSE = 'CLOSE_COLLAPSE';
// 添加实体
export const ADD_STRUCTURES = 'ADD_STRUCTURES';
export const REMOVE_STRUCTURE = 'REMOVE_STRUCTURE';
export const REPLACE_STRUCTURE = 'REPLACE_STRUCTURE';

// 替换相关的action
export const ADD_PARENT_CHILDREN = 'ADD_PARENT_CHILDREN';
export const REMOVE_PARENT_CHILDREN = 'REMOVE_PARENT_CHILDREN';
export const UPDATE_CURRENT_CHILDREN = 'UPDATE_CURRENT_CHILDREN';

export const FETCH_PARENT = 'FETCH_PARENT';

export const SUBORDINATES_REQUEST = 'SUBORDINATES_REQUEST';
export const SUBORDINATES_SUCCESS = 'SUBORDINATES_SUCCESS';
export const SUBORDINATES_FAILURE = 'SUBORDINATES_FAILURE';
// 更新下属数组
export const UPDATE_ENTITY_CHILDS = 'UPDATE_ENTITY_CHILDS';

// 更新高亮节点
export const CLEAR_HIGHLIGHT = 'CLEAR_HIGHLIGHT';
export const UPDATE_HIGHLIGHT = 'UPDATE_HIGHLIGHT';

export const UPDATE_IS_LOADING = 'UPDATE_IS_LOADING';
export const UPDATE_FIRST_LEVEL_LOADING = 'UPDATE_FIRST_LEVEL_LOADING';

export const SET_BATCH_MODE = 'SET_BATCH_MODE';
export const TOGGLE_BRANCH = 'TOGGLE_BRANCH';
export const RESET_STRUCTURE = 'RESET_STRUCTURE';
export const FINISH_STRUCTURE_REFRESH = 'FINISH_STRUCTURE_REFRESH';
export const UPDATE_MOVING_IDS = 'UPDATE_MOVING_IDS';

export const setBatchMode = batchMode => ({ type: SET_BATCH_MODE, payload: { batchMode } }); //切换批量模式
export const toggleBranchSelection = accountId => ({ type: TOGGLE_BRANCH, payload: { accountId } }); //勾选或取消一个分支

const PAGE_SIZE = 20;

// 只记录从顶层沿展开路径可见的节点，已收起分支中的缓存不参与恢复。
const getExpandedPages = users => {
  const pages = Object.create(null);

  const visit = id => {
    const user = users[id];
    if (id && user?.collapsed !== false) return;

    pages[id] = user?.pageIndex || 1;
    user?.subordinates?.forEach(visit);
  };

  visit(COMPANY_FAKE_ACCOUNTID);
  return pages;
};

// 全部或部分写入成功后重置整棵树；失败列表为空时不能推断部分成功。
const refreshStructure =
  (accountIds, { success, failedAccountIds }) =>
  async (dispatch, getState) => {
    if (
      success !== true &&
      (!failedAccountIds.length || accountIds.every(id => failedAccountIds.some(item => item.accountId === id)))
    ) {
      return;
    }

    const state = getState();
    const expandedPages = state.restoreExpandedPages || getExpandedPages(state.entities.users);
    dispatch({ type: RESET_STRUCTURE, payload: { expandedPages } });
    const { treeVersion } = getState();
    const isCurrent = () => getState().treeVersion === treeVersion;

    // 按新树逐层恢复，每个分支最多读到刷新前的页数。
    const restoreBranch = async id => {
      for (let pageIndex = 1; isCurrent() && pageIndex <= expandedPages[id]; pageIndex++) {
        let source;

        try {
          source = await dispatch(fetchSubordinates(id, pageIndex, { restoring: true }));
        } catch {
          break;
        }

        if (!isCurrent()) return;
        const user = getState().entities.users[id];
        if (!user || !source.length) break;

        if (id && pageIndex === 1) dispatch(updateCollapse(id));
        if (user.subordinates.length >= user.subTotalCount) break;
      }

      const { [id]: parent } = getState().entities.users;
      if (!parent || parent.collapsed) return;
      for (const childId of parent.subordinates || []) {
        if (!isCurrent()) return;
        const child = getState().entities.users[childId];

        if (expandedPages[childId] && (child?.hasSub || child?.subordinates?.length)) {
          await restoreBranch(childId);
        }
      }
    };

    try {
      dispatch(initRoot());
      dispatch(updateCollapse());
      await restoreBranch(COMPANY_FAKE_ACCOUNTID);
    } finally {
      dispatch({ type: FINISH_STRUCTURE_REFRESH, payload: { treeVersion } });
    }
  };

// 按成员锁定在途移动；成功后清空旧树，重新查询，避免旧上级残留已移动节点。
export const moveStructure =
  ({ accountIds, targetParentId }) =>
  async (dispatch, getState, { projectId }) => {
    if (accountIds.some(id => getState().movingIds.includes(id))) return false;
    dispatch({ type: UPDATE_MOVING_IDS, payload: { accountIds, moving: true } });

    try {
      const res = await StructureController.moveStructureNode(
        { projectId, accountIds, targetParentId },
        { silent: true },
      );

      const success = res.success === true;

      if (success) {
        alert(_l('移动成功'));
      } else {
        alert(_l('移动失败'), 2);
      }

      await dispatch(refreshStructure(accountIds, res));
      return success;
    } catch (error) {
      alertIfNotUnauthorized(error, _l('移动失败'), 2);
      return false;
    } finally {
      dispatch({ type: UPDATE_MOVING_IDS, payload: { accountIds, moving: false } });
    }
  };

// 批量移除所选分支，复用移动后的整树刷新流程。
export const removeStructures =
  ({ accountIds }) =>
  async (dispatch, getState, { projectId }) => {
    try {
      const res = await StructureController.removeParentIDs({ projectId, accountIds }, { silent: true });
      const success = res.success === true;

      if (success) {
        alert(_l('移除成功'));
      } else {
        alert(_l('移除失败'), 2);
      }

      await dispatch(refreshStructure(accountIds, res));
      return success;
    } catch (error) {
      alertIfNotUnauthorized(error, _l('移除失败'), 2);
      return false;
    }
  };

// 公司节点
export const initRoot =
  () =>
  (dispatch, getState, { projectId }) => {
    const project = getCurrentProject(projectId, true);
    dispatch({
      type: ADD_STRUCTURES,
      payload: {
        source: [
          {
            projectId,
            fullname: project.companyName,
            accountId: COMPANY_FAKE_ACCOUNTID,
          },
        ],
      },
    });
  };

export const updateCollapse = (id = COMPANY_FAKE_ACCOUNTID, open = true) => ({
  type: open ? OPEN_COLLAPSE : CLOSE_COLLAPSE,
  payload: {
    id,
  },
});

export const addSubordinates =
  ({ id, accounts, callback }) =>
  (dispatch, getState, { projectId }) => {
    StructureController.addStructure({
      projectId,
      isTop: id === COMPANY_FAKE_ACCOUNTID,
      parentId: id,
      accountIds: _.map(accounts, _ => _.accountId),
    }).then(res => {
      if (res && res.success) {
        dispatch(setBatchMode(false));
        const { failedAccountIds } = res;
        let successAccounts = accounts;

        if (failedAccountIds && failedAccountIds.length) {
          successAccounts = _.filter(
            accounts,
            account => failedAccountIds.findIndex(({ accountId }) => accountId === account.accountId) === -1,
          );

          alert(
            _l(
              '添加失败：%0',
              failedAccountIds
                .map(
                  ({ accountId, failMessage }) =>
                    _.find(accounts, account => account.accountId === accountId).fullname + failMessage,
                )
                .join(','),
            ),
            2,
          );
        }

        if (_.isElement(successAccounts)) return;

        const { users = {} } = getState().entities;
        const { subordinates = [], subTotalCount } = users[id] || {};
        callback && callback();
        // 添加实体
        dispatch({
          type: ADD_STRUCTURES,
          payload: {
            source: successAccounts,
          },
        });
        // 添加实体上下级
        if (id && subordinates.length !== subTotalCount) {
          dispatch(fetchSubordinates(id));
        } else {
          dispatch({
            type: UPDATE_ENTITY_CHILDS,
            payload: {
              id,
              source: successAccounts,
              totalCount: !id
                ? users[id].subTotalCount
                : users[id].subTotalCount + _.map(accounts, _ => _.accountId).length,
            },
          });
        }

        if (id) {
          _.map(accounts, _ => _.accountId).forEach(n => {
            dispatch(fetchSubordinates(n));
          });
        } else {
          dispatch(fetchRootSubordinates(''));
        }

        dispatch(updateCollapse(id));
      } else {
        alert(_l('操作失败'), 2);
      }
    });
  };

/**
 * 替换当前节点
 * @param { object } params
 * @param { object } params.account userModel
 * @param { string } params.replacedAccountId 替换的节点
 * @param { string } params.parentId 替换的节点的父节点 update children用
 */
export const replaceStructure =
  ({ account, parentId, replacedAccountId, callback }) =>
  (dispatch, getState, { projectId }) => {
    const { accountId } = account;
    StructureController.replaceUserStructure({
      projectId,
      replacedAccountId,
      accountId,
    }).then(res => {
      if (res === 1) {
        dispatch(setBatchMode(false));
        const { accountId } = account;
        callback && callback();
        // 添加实体
        dispatch({
          type: ADD_STRUCTURES,
          payload: {
            source: [account],
          },
        });
        // 父实体修改
        // 删除
        dispatch({
          type: REMOVE_PARENT_CHILDREN,
          payload: {
            id: parentId,
            removeId: replacedAccountId,
          },
        });
        // 添加
        dispatch({
          type: ADD_PARENT_CHILDREN,
          payload: {
            id: parentId,
            addId: accountId,
          },
        });
        // 下属替换
        dispatch({
          type: UPDATE_CURRENT_CHILDREN,
          payload: {
            id: accountId,
            replacedAccountId,
          },
        });
        dispatch(fetchSubordinates(parentId));
      } else if (res === 10001) {
        alert(_l('该员工已离职'), 2);
      } else if (res === 10002) {
        alert(_l('汇报关系已存在'), 2);
      } else {
        alert(_l('操作失败'), 2);
      }
    });
  };

/**
 * 移除节点
 */
export const removeStructure =
  ({ parentId, accountId, callback }) =>
  (dispatch, getState, { projectId }) => {
    StructureController.removeParentID({
      projectId,
      accountId,
    }).then(res => {
      if (res === 1) {
        dispatch(setBatchMode(false));
        callback && callback();
        // 父实体修改
        dispatch({
          type: REMOVE_PARENT_CHILDREN,
          payload: {
            id: parentId,
            removeId: accountId,
          },
        });
        // 实体集删除
        dispatch({
          type: REMOVE_STRUCTURE,
          payload: {
            id: accountId,
          },
        });
        if (parentId) {
          dispatch(fetchSubordinates(parentId, 1));
        } else {
          dispatch(fetchRootSubordinates(parentId, 1));
        }
      } else if (res === 10001) {
        alert(_l('该员工已离职'), 2);
      } else if (res === 10002) {
        alert(_l('汇报关系已存在'), 2);
      } else {
        alert(_l('操作失败'), 2);
      }
    });
  };

export const fetchRootSubordinates =
  (parentId, pageIndex = 1) =>
  (dispatch, getState, { projectId }) => {
    const version = getState().treeVersion;
    dispatch({ type: SUBORDINATES_REQUEST, payload: { id: parentId } });
    pageIndex <= 1 && dispatch({ type: UPDATE_IS_LOADING, payload: { data: true } });
    pageIndex > 1 && dispatch({ type: UPDATE_FIRST_LEVEL_LOADING, payload: { data: true } });
    return StructureController.pagedGetAccountList({
      projectId,
      pageIndex,
      pageSize: PAGE_SIZE,
      parentId: parentId || '',
    }).then(
      ({ totalCount, pagedDatas: source }) => {
        if (getState().treeVersion !== version) return;
        dispatch({ type: ADD_STRUCTURES, payload: { source } });
        dispatch({
          type: UPDATE_ENTITY_CHILDS,
          payload: {
            id: parentId,
            source,
            pageIndex,
            moreLoading: false,
            totalCount,
          },
        });
        dispatch({ type: UPDATE_IS_LOADING, payload: { data: false } });
        dispatch({ type: UPDATE_FIRST_LEVEL_LOADING, payload: { data: false } });
      },
      error => {
        if (getState().treeVersion !== version) return;
        dispatch({ type: SUBORDINATES_FAILURE, payload: { id: parentId, error } });
        dispatch({ type: UPDATE_IS_LOADING, payload: { data: false } });
      },
    );
  };

export const fetchSubordinates =
  (parentId, pageIndex = 1, { restoring = false } = {}) =>
  (dispatch, getState, { projectId }) => {
    const version = getState().treeVersion;

    // 恢复时由主树统一显示加载，避免首次查询失败留下空缓存而影响手动展开重试。
    if (!restoring) {
      dispatch({ type: UPDATE_ENTITY_CHILDS, payload: { id: parentId, source: [], moreLoading: true } });
    }

    return StructureController.pagedGetAccountList({
      projectId,
      pageIndex,
      pageSize: PAGE_SIZE,
      parentId: parentId || '',
    }).then(({ pagedDatas: source, totalCount }) => {
      if (getState().treeVersion !== version) return [];
      dispatch({ type: ADD_STRUCTURES, payload: { source } });
      dispatch({
        type: UPDATE_ENTITY_CHILDS,
        payload: { id: parentId, source, pageIndex, moreLoading: false, totalCount },
      });
      return source;
    });
  };

/**
 * 获取上司数组
 */
export const fetchParent =
  (id, isDirect = false) =>
  (dispatch, getState, { projectId }) => {
    return StructureController.getParentsByAccountId({
      accountId: id,
      projectId,
      isDirect,
    }).then(parents => {
      if (parents && parents.length) {
        const parentIds = _.map(parents, p => p.accountId);
        parentIds.reverse().forEach(it => {
          dispatch(fetchSubordinates(it))
            .then(source => {
              const users = getState().entities.users;
              const accountIds = _.reduce(
                source,
                (result, { accountId }) => {
                  const subordinates = (users[accountId] || {}).subordinates;
                  return result.concat(subordinates || []);
                },
                [],
              );
              return accountIds;
            })
            .then(accountIds => {
              // 获取数据完后全部展开父节点
              _.forEach(parentIds.concat(accountIds), id => {
                dispatch(updateCollapse(id));
              });

              dispatch({
                type: UPDATE_HIGHLIGHT,
                payload: {
                  highLightId: id,
                  highLightRootId: parentIds[0],
                },
              });
            });
        });
      } else {
        dispatch({
          type: UPDATE_HIGHLIGHT,
          payload: {
            highLightId: id,
            highLightRootId: id,
          },
        });
      }
    });
  };

export const loadMore = (parentId, pageIndex) => dispatch => {
  if (parentId) {
    dispatch(fetchSubordinates(parentId, pageIndex));
  } else {
    dispatch(fetchRootSubordinates(parentId, pageIndex));
  }
};
