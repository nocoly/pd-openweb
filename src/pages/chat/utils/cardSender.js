import moment from 'moment';
import createLinksForMessage from 'src/components/comment/utils/createLinksForMessage';
import { pathCompletion } from 'src/utils/platform/navigation/path';
import Constant from './constant';

const _initPost = function (acceptor, options, callback) {
  options.openCreateFeed({
    openCreateShare: options.openCreateShare,
    defaultPostType: options.defaultType,
    showType: options.showType,
    createShare: options.showSuccessTip || false,
    postMsg: options.postMsg,
    selectGroupOptions: {
      defaultValue: options.isPost ? acceptor.id : '',
      defaultValueAllowChange: false,
    },
    callback(post) {
      const message = {
        type: Constant.MSGTYPE_CARD,
        card: {
          md: post.postType === '7' ? 'vote' : 'post',
          entityid: post.postID,
          url: pathCompletion('/feeddetail?itemID=' + post.postID),
          title: createLinksForMessage({
            message: post.message,
            rUserList: post.rUserList,
            rGroupList: post.rGroupList,
            categories: post.categories,
            noLink: true,
            filterFace: true,
            filterTask: true,
          }).slice(0, 300),
          text: '',
        },
      };
      callback(message);
    },
  });
};

/**
 * 选择任务
 * @param {Function} openRelationControl 当前聊天工具栏持有的关联选择弹窗
 */
export const selectTask = openRelationControl => {
  return new Promise(resolve => {
    const onSubmit = task => {
      const { sid, name } = task;
      const message = {
        type: Constant.MSGTYPE_CARD,
        card: {
          md: 'task',
          entityid: sid,
          url: pathCompletion('/apps/task/task_' + sid),
          title: name,
          text: '',
        },
      };
      resolve(message);
    };

    openRelationControl({ types: [1], onSubmit, onCancel: () => resolve(null) });
  });
};

/**
 * 选择日程
 * @param {Function} openRelationControl 当前聊天工具栏持有的关联选择弹窗
 */
export const selectSchedule = openRelationControl => {
  return new Promise(resolve => {
    const onSubmit = item => {
      const { sid, name, sidext } = item;
      const message = {
        type: Constant.MSGTYPE_CARD,
        card: {
          md: 'calendar',
          entityid: sid,
          url: pathCompletion('/apps/calendar/detail_' + sid),
          title: name,
          text: '',
        },
      };

      if (sidext) {
        message.card.url += '_' + moment(sidext).format('YYYYMMDDHHmmss');
        message.card.entityid += '_' + moment(sidext).format('YYYYMMDDHHmmss');
      }

      resolve(message);
    };

    openRelationControl({ types: [3], onSubmit, onCancel: () => resolve(null) });
  });
};

/**
 * 投票
 * @param {*} acceptor
 * @param {*} options
 */
export const newVote = (acceptor, options) => {
  return new Promise(resolve => {
    _initPost(
      acceptor,
      {
        openCreateFeed: options.openCreateFeed,
        openCreateShare: options.openCreateShare,
        defaultType: 7,
        isPost: acceptor.isPost,
        showSuccessTip: options.showSuccessTip,
        showType: ['post', 'vote'],
      },
      message => {
        resolve(message);
      },
    );
  });
};

/**
 * 动态
 * @param {*} acceptor
 * @param {*} options
 */
export const newFeed = (acceptor, options) => {
  return new Promise(resolve => {
    _initPost(
      acceptor,
      {
        openCreateFeed: options.openCreateFeed,
        openCreateShare: options.openCreateShare,
        defaultType: 0,
        isPost: acceptor.isPost,
        postMsg: options.postMsg || '',
        showSuccessTip: options.showSuccessTip,
        showType: ['post', 'attachment'],
      },
      message => {
        resolve(message);
      },
    );
  });
};
