import React from 'react';
import { Route, Switch } from 'react-router-dom';
import { COMPUTE_DETAIL_PATH } from 'src/pages/compute/core/detailPath';
import { addSubPathOfRoute } from 'src/utils/platform/navigation/path';
import { createRouteElements } from '../components/LazyRoute';
import { withoutHeaderUrl } from '../routes/main';
import { PAGE_HEADER_ROUTE_CONFIG } from '../routes/pageHeader';

const renderHeaderRoutes = createRouteElements();
export default () => (
  <Switch>
    <Route path={addSubPathOfRoute(COMPUTE_DETAIL_PATH)} component={null} />
    <Route path={withoutHeaderUrl} component={null} />
    <Route
      render={() => (
        <header>
          <Switch>{renderHeaderRoutes(PAGE_HEADER_ROUTE_CONFIG)}</Switch>
        </header>
      )}
    />
  </Switch>
);
