import { generatePath } from 'react-router-dom';
import { addSubPathOfRoute } from 'src/utils/platform/navigation/path';

export const COMPUTE_DETAIL_PATH = '/compute/apps/:computeId';
export const COMPUTE_CONSUMPTION_PATH = `${COMPUTE_DETAIL_PATH}/consumption`;

export function getComputeDetailSearch(projectId, search) {
  const params = new URLSearchParams(search);
  params.set('projectId', projectId);
  return `?${params}`;
}

export const getComputeDetailPath = (computeId, path = COMPUTE_DETAIL_PATH) =>
  addSubPathOfRoute(generatePath(path, { computeId }));
