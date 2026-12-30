import adminApi from '../api/admin';
import computeApi from '../api/apps';

export default async function waitForTask(target, kind, submission, options) {
  // 已受理的写请求只查询原任务，避免重复提交。
  const receipt = await submission.catch(error => {
    if (error.data?.admitted && error.data.task?.kind === kind && error.data.task.id) return error.data;
    throw error;
  });
  return waitForTaskReceipt(target, kind, receipt, options);
}

export async function waitForTaskIfAdmitted(target, kind, submission, options) {
  const result = await submission.catch(error => {
    const receipt = error.data;
    if (receipt?.admitted && receipt.task?.kind === kind && ['queued', 'running'].includes(receipt.task.state))
      return receipt;
    throw error;
  });
  if (result?.admitted) await waitForTaskReceipt(target, kind, result, options);
  return result;
}

async function waitForTaskReceipt(target, kind, receipt, options) {
  const taskId = receipt?.task?.id;
  if (!receipt?.admitted || !taskId) throw new Error(_l('操作任务响应异常'));

  let task = receipt.task;
  const deadline = Date.now() + 120000;

  while (true) {
    if (task?.id !== taskId || task.kind !== kind) {
      throw new Error(_l('操作任务响应异常'));
    }

    if (task.state === 'succeeded') return;
    if (!['queued', 'running'].includes(task.state)) throw new Error(task.message || _l('操作未完成'));
    if (Date.now() >= deadline) throw new Error(_l('等待操作结果超时'));

    await new Promise(resolve => setTimeout(resolve, 1000));
    const params = { ...target, task: taskId };
    task = target.org ? await adminApi.getOrgAppTask(params, options) : await computeApi.getAppTask(params, options);
  }
}
