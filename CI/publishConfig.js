const API_SERVER = {
  local: '/wwwapi/',
};

const WEBPACK_PUBLIC_PATH = {
  local: '/dist/pack/',
};

const apiServer = process.env.API_SERVER || API_SERVER[process.env.PUBLIC] || '/wwwapi/';

module.exports = {
  apiServer,
  workflowApiServer: process.env.WORKFLOW_API_SERVER || apiServer,
  reportApiServer: process.env.REPORT_API_SERVER || apiServer,
  integrationApiServer: process.env.INTEGRATION_API_SERVER || apiServer,
  datapipelineApiServer: process.env.DATA_PIPELINE_API_SERVER || apiServer,
  computeApiServer: process.env.COMPUTE_API_SERVER || apiServer,
  webpackPublicPath: process.env.WEBPACK_PUBLIC_PATH || WEBPACK_PUBLIC_PATH[process.env.PUBLIC] || '/dist/pack/',
  API_SERVER,
};
