import moment from 'moment';

export function formatDeploymentTime(value) {
  if (!value || String(value).startsWith('0001-')) return '';
  const time = moment(value);
  return time.isValid() ? time.utcOffset(480).format('YYYY/MM/DD HH:mm:ss') : '';
}

export function releaseLabel(sequence, id) {
  if (!Number.isInteger(sequence) || sequence <= 0) return '';
  const digits = '零一二三四五六七八九';
  const number =
    sequence < 10
      ? digits[sequence]
      : sequence < 100
        ? (sequence >= 20 ? digits[Math.floor(sequence / 10)] : '') +
          '十' +
          (sequence % 10 ? digits[sequence % 10] : '')
        : sequence;
  const label = _l('第%0版', number);
  return id && !id.startsWith('access-') ? _l('%0（%1）', label, id.slice(0, 8)) : label;
}

function managedResult({ status, operationType } = {}) {
  if (status === 'succeeded') return ['success', operationType === 'access' ? _l('访问方式已更新') : _l('部署成功')];
  if (status === 'queued') return ['processing', _l('等待部署')];
  if (status === 'running') return ['processing', _l('部署中')];
  if (status === 'failed') return ['error', _l('部署失败')];
  if (['reconciling', 'needs_attention'].includes(status)) return ['warning', _l('结果待确认')];
  if (status === 'superseded') return [undefined, _l('部署已取消')];
  return [undefined, _l('状态未知')];
}

export function managedDeploymentRow(row) {
  const stamp = formatDeploymentTime(row.deployment?.submittedAt);
  const access = row.deployment?.operationType === 'access' || row.id.startsWith('access-');
  return {
    ...row,
    label: (!access && releaseLabel(row.sequence, row.id)) || '—',
    timeLabel: stamp ? _l('%0（提交）', stamp) : '—',
    result: managedResult(row.deployment),
  };
}
