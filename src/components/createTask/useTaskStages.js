import { useEffect, useState } from 'react';
import taskAjax from 'src/api/taskCenter';
import { alertIfNotUnauthorized } from 'src/utils/services/request/error';

const EMPTY_STAGES = [];

export default function useTaskStages(projectId, folderId) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!folderId) return;

    let cancelled = false;
    taskAjax
      .getFolderStage({ projectID: projectId, folderID: folderId })
      .then(source => {
        if (cancelled) return;
        if (!source.status) throw new Error();
        const options = (source.data || []).map(stage => ({ label: stage.name, value: stage.id }));
        setResult({ projectId, folderId, options });
      })
      .catch(error => {
        if (cancelled) return;
        setResult({ projectId, folderId, options: EMPTY_STAGES });
        alertIfNotUnauthorized(error, _l('操作失败，请稍后再试'), 2);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, folderId]);

  const loaded = !!folderId && result?.projectId === projectId && result.folderId === folderId;
  return { options: loaded ? result.options : EMPTY_STAGES, loaded };
}
