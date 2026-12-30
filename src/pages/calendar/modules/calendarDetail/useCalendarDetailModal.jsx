import React, { lazy, Suspense } from 'react';
import useFunctionWrapComponent from 'ming-ui/hooks/useFunctionWrapComponent';

const LazyCalendarDetail = lazy(() => import('./index').then(module => ({ default: module.CalendarDetailContainer })));

function CalendarDetailModalLoader(props) {
  return (
    <Suspense fallback={null}>
      <LazyCalendarDetail {...props} />
    </Suspense>
  );
}

export function useCalendarDetailModal() {
  return useFunctionWrapComponent(CalendarDetailModalLoader);
}
