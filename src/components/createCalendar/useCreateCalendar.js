import React, { lazy, Suspense } from 'react';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';
import { useCreateShare } from 'src/components/createShare/createShare';

const LoadableCreateCalendarModal = lazy(() => import('./CreateCalendarModal'));

function CreateCalendarModalLoader(props) {
  return (
    <Suspense fallback={null}>
      <LoadableCreateCalendarModal {...props} />
    </Suspense>
  );
}

export default function useCreateCalendar() {
  const { open: openCreateShare, holder: createShareHolder } = useCreateShare();
  const getComponentProps = React.useCallback(
    props => ({
      ...props,
      visibleName: 'open',
      // 附件分享成功会关闭创建入口，后续邀请弹窗应由仍存活的外层 owner 持有。
      openCreateShare: props?.openCreateShare || openCreateShare,
    }),
    [openCreateShare],
  );
  const { open, holder: createCalendarHolder } = useFunctionWrapComponent(CreateCalendarModalLoader, getComponentProps);

  return {
    open,
    holder: (
      <>
        {createCalendarHolder}
        {createShareHolder}
      </>
    ),
  };
}
