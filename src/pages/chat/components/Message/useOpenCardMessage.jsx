import React, { lazy, Suspense, useCallback } from 'react';
import moment from 'moment';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';
import ChatController from 'src/api/chat';
import kc from 'src/api/kc';
import postAjax from 'src/api/post';
import { usePreviewAttachments } from 'src/components/previewAttachments/previewAttachments';
import { useCalendarDetailModal } from 'src/pages/calendar/modules/calendarDetail/useCalendarDetailModal';
import { useFeedDetailDialog } from '../Feeds/useFeedDetailDialog';

const TaskDetail = lazy(() => import('src/pages/task/containers/taskDetail/taskDetail'));
const RecordInfoWrapper = lazy(() => import('src/pages/worksheet/common/recordInfo/RecordInfoWrapper.jsx'));

function CardMessageDialog({ card, visible, onClose }) {
  const { md, entityid, extra } = card;

  return (
    <Suspense fallback={null}>
      {md === 'task' && <TaskDetail visible={visible} taskId={entityid} openType={3} closeCallback={onClose} />}
      {md === 'worksheetrow' && (
        <RecordInfoWrapper
          visible={visible}
          from={3}
          hideRecordInfo={onClose}
          appId={extra?.appId}
          viewId={extra?.viewId}
          recordId={extra?.rowId}
          worksheetId={entityid}
        />
      )}
    </Suspense>
  );
}

export function useOpenCardMessage() {
  const { open: openPreviewAttachments, holder: previewHolder } = usePreviewAttachments();
  const { open: openFeedDetailDialog, holder: feedHolder } = useFeedDetailDialog();
  const { open: openCalendarDetail, holder: calendarHolder } = useCalendarDetailModal();
  const { open: openCardDialog, holder: cardHolder } = useFunctionWrapComponent(CardMessageDialog);
  const open = useCallback(
    (card, cardDetails) => {
      const { md, url, entityid } = card;

      // 移动端链接卡片可能不带 md。
      if (!md || md === 'url' || md === 'kcfolder' || md === 'worksheet') {
        window.open(url);
        return;
      }

      switch (md) {
        case 'kcfile':
          return kc.getNodeDetail({ id: entityid }).then(result =>
            openPreviewAttachments(
              {
                attachments: [result],
                callFrom: 'kc',
                hideFunctions: ['editFileName'],
              },
              {},
            ),
          );
        case 'post':
        case 'vote':
          return postAjax.getPostDetail({ postId: entityid }).then(postItem => {
            if (postItem?.ban === '1') {
              alert(_l('暂无权限查看该动态或者该动态已经被删除'), 2);
              return;
            }

            if (postItem?.success !== '1') return;

            openFeedDetailDialog({
              postItem: {
                ...postItem,
                commentCount:
                  typeof postItem.commentCount === 'number'
                    ? postItem.commentCount
                    : parseInt(postItem.commentCount, 10),
                likeCount:
                  typeof postItem.likeCount === 'number' ? postItem.likeCount : parseInt(postItem.likeCount, 10),
                categories: postItem.categories || [],
                tags: postItem.tags || [],
              },
            });
          });
        case 'calendar': {
          const [calendarId, time] = entityid.split('_');

          if (!time) return openCalendarDetail({ calendarId, recurTime: '' });

          // 普通卡片复用已加载的详情；引用卡片或详情仍在加载时按需获取。
          if (cardDetails?.recurTime) {
            return openCalendarDetail({ calendarId, recurTime: moment(cardDetails.recurTime).toISOString() });
          }

          return ChatController.getCardDetails({ calendar: entityid }).then(result => {
            const recurTime = result?.calendars?.[0]?.recurTime;
            if (!recurTime) return;

            openCalendarDetail({ calendarId, recurTime: moment(recurTime).toISOString() });
          });
        }

        case 'task':
        case 'worksheetrow':
          return openCardDialog({ card });
        default:
          break;
      }
    },
    [openPreviewAttachments, openFeedDetailDialog, openCalendarDetail, openCardDialog],
  );

  return {
    open,
    holder: (
      <>
        {previewHolder}
        {feedHolder}
        {calendarHolder}
        {cardHolder}
      </>
    ),
  };
}
