import { useEffect, useState } from 'react';
import { PERMISSION_ENUM } from 'src/utils/domain/security/permission';
import {
  FEATURE_PERMISSION,
  getMyPermissions,
  hasFeaturePermission,
  hasPermission,
} from 'src/utils/services/security/permission';

export default function useComputeAccess(projectId) {
  const { accountId, projects } = md.global.Account || {};
  const isMember = Boolean(accountId && projects?.some(project => project.projectId === projectId));
  const [permission, setPermission] = useState();
  useEffect(() => {
    if (!isMember) return;
    let active = true;
    getMyPermissions(projectId, false)
      .catch(() => [])
      .then(ids => {
        if (active) setPermission({ projectId, accountId, ids: ids || [] });
      });
    return () => {
      active = false;
    };
  }, [projectId, accountId, isMember]);

  const checked = permission?.projectId === projectId && permission?.accountId === accountId;
  const ids = isMember && checked ? permission.ids : [];
  const canManageOrg = hasPermission(ids, PERMISSION_ENUM.COMPUTE);
  const canCreate =
    isMember &&
    (hasFeaturePermission(projectId, FEATURE_PERMISSION.CREATE_COMPUTE) ||
      hasPermission(ids, PERMISSION_ENUM.CREATE_COMPUTE_FEATURE));
  const canManage = app => isMember && app?.org === projectId && (accountId === app.creator?.accountId || canManageOrg);
  return { isMember, canCreate, canManageOrg, canManage, loading: isMember && !checked };
}
