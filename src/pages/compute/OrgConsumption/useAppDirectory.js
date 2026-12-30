import { useEffect, useState } from 'react';
import appsApi from '../api/apps';

const loadDirectory = async (projectId, abortController) => {
  const directory = new Map();
  const pageSize = 100;

  for (let page = 1; ; page++) {
    const data = await appsApi.listApps(
      { createdByMe: false, page, pageSize },
      { abortController, silent: true, headers: { 'X-HAP-Compute-Org': projectId } },
    );
    const { apps, total } = data;

    if (
      data.statusSource !== 'platform_record' ||
      data.page !== page ||
      data.pageSize !== pageSize ||
      !Array.isArray(apps) ||
      apps.length > pageSize ||
      total < 0 ||
      !Number.isInteger(total)
    ) {
      throw new Error(_l('Compute 列表数据异常'));
    }

    apps.forEach(app => directory.set(app.name, app.creator?.name));
    if (directory.size === total) return directory;
    if (apps.length < pageSize || page * pageSize >= total || page >= 100) throw new Error(_l('Compute 列表数据异常'));
  }
};

const useAppDirectory = projectId => {
  const [directory, setDirectory] = useState();

  useEffect(() => {
    const abortController = new AbortController();
    loadDirectory(projectId, abortController)
      .then(apps => {
        if (!abortController.signal.aborted) setDirectory(apps);
      })
      .catch(error => {
        if (abortController.signal.aborted) return;
        setDirectory(null);
        alert(error.message, 2);
      });
    return () => abortController.abort();
  }, [projectId]);

  return directory;
};

export default useAppDirectory;
