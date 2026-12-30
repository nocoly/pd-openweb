import React, { lazy, Suspense } from 'react';
import { CHART_DEFINITIONS } from '../common/chartRegistry';
import { Loading } from '../components/ChartStatus';
import VerificationDataLength from './VerificationDataLength';

const createChart = (loader, { verifyLength = false } = {}) => {
  const LazyChart = lazy(() =>
    loader().then(component => ({
      default: verifyLength ? VerificationDataLength(component.default) : component.default,
    })),
  );

  return props => (
    <Suspense fallback={<Loading />}>
      <LazyChart {...props} />
    </Suspense>
  );
};

const charts = CHART_DEFINITIONS.reduce((result, { load, type, verifyLength }) => {
  result[type] = createChart(load, { verifyLength });
  return result;
}, {});

export default charts;
