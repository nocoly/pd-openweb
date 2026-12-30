import React, { useState } from 'react';
import { Icon, Support } from 'ming-ui';
import { Button, Modal } from 'ming-ui/antd-components';

const BillingRules = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button type="text" onClick={() => setOpen(true)}>
        {_l('计费规则')} <Icon icon="info_outline" />
      </Button>
      <Modal
        open={open}
        title={_l('Compute 计费规则')}
        width={660}
        onCancel={() => setOpen(false)}
        footer={<Button onClick={() => setOpen(false)}>{_l('关闭')}</Button>}
      >
        <h3>{_l('按用量收费')}</h3>
        <p>
          {_l('根据网站应用和后端服务的实际资源用量，优先扣除组织 AI 福利点，不足时再扣除信用点')}{' '}
          <Support href="https://help.mingdao.com/compute#billing">
            <Button type="link" size="small">
              {_l('详细说明')} <Icon icon="launch" />
            </Button>
          </Support>
        </p>
        <h3>{_l('活跃与非活跃 Compute')}</h3>
        <ul>
          <li>{_l('活跃 Compute：当天未暂停的运行时长满 6 小时，单独计费，每个每天最低 1 信用点')}</li>
          <li>
            {_l(
              '非活跃 Compute：当天未暂停的运行时长不满 6 小时（如全天暂停，或开启不到 6 小时就暂停/删除），合并计费，每天最低 1 信用点',
            )}
          </li>
        </ul>
        <p>{_l('实际用量费用超过最低费用时，按实际费用收取，最低费用不额外叠加')}</p>
        <h3>{_l('每天自动结算')}</h3>
        <p>{_l('按天统计费用，于次日凌晨 01:00—02:00 发起结算')}</p>
        <h3>{_l('信用点不足时')}</h3>
        <p>{_l('Compute 自动暂停，信用点充足后自动恢复。资源保留 7 天，到期信用点仍不足将销毁资源')}</p>
      </Modal>
    </>
  );
};

export default BillingRules;
