import React, { Fragment, useState } from 'react';
import { Icon } from 'ming-ui';
import { Button } from 'ming-ui/antd-components';
import { useBuriedUpgradeVersionDialog } from 'src/components/upgradeVersion';
import { isDisabledKnowledge } from '../../core/utils';
import CreateKnowledge from '../CreateKnowledge';

const CreateRagEntry = props => {
  const { open: buriedUpgradeVersionDialog, holder: buriedUpgradeVersionHolder } = useBuriedUpgradeVersionDialog();

  const { projectId, overLimit } = props;
  const [visible, setVisible] = useState(false);

  const handleCreateKnowledge = () => {
    if (isDisabledKnowledge(projectId, false, undefined, buriedUpgradeVersionDialog)) return;

    setVisible(true);
  };

  return (
    <Fragment>
      {buriedUpgradeVersionHolder}
      <Button
        type="primary"
        shape="round"
        disabled={overLimit}
        icon={<Icon icon="plus" />}
        onClick={handleCreateKnowledge}
      >
        {_l('向量知识库')}
      </Button>
      {visible && <CreateKnowledge {...props} onClose={() => setVisible(false)} />}
    </Fragment>
  );
};

export default CreateRagEntry;
