import computeApi from '../../../api/apps';
import waitForTask from '../../../core/waitForTask';

export const submitAction = async ({ type, row, projectId, values, abortController }) => {
  const target = { app: row.name };
  const options = { abortController, silent: true, headers: { 'X-HAP-Compute-Org': projectId } };
  const writeOptions = { ...options, headers: { ...options.headers, 'If-Match': JSON.stringify(row.incarnation) } };
  if (!row.incarnation) throw new Error(_l('无法确认 Compute 实例，请刷新列表后重新操作。'));

  if (type === 'edit') {
    await computeApi.updateAppMetadata(
      { ...target, body: { displayName: values.displayName.trim(), description: values.description ?? '' } },
      writeOptions,
    );
    return _l('基础信息已保存');
  }

  if (type === 'delete') {
    await computeApi.deleteApp(target, writeOptions);
    return _l('已提交删除');
  }

  const current = await computeApi.getAppDetails(target, options);
  const state = row.control?.state;

  if (
    current.incarnation !== row.incarnation ||
    current.task ||
    !['new', 'running'].includes(current.status) ||
    !['enabled', 'disabled'].includes(state) ||
    current.control?.state !== state
  ) {
    throw new Error(_l('Compute 运行状态已变化，请刷新列表后重新确认操作。'));
  }

  const enabled = state === 'disabled';
  await waitForTask(
    target,
    'api.control',
    computeApi.setAppEnabled({ ...target, body: { enabled } }, writeOptions),
    options,
  );
  const latest = await computeApi.getAppDetails(target, options);

  if (
    latest.incarnation !== row.incarnation ||
    latest.task ||
    latest.control?.state !== (enabled ? 'enabled' : 'disabled')
  ) {
    throw new Error(latest.control?.message || (enabled ? _l('尚未确认开启结果') : _l('尚未确认暂停结果')));
  }

  return enabled ? _l('Compute 已开启') : _l('Compute 已暂停');
};
