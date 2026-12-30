import React from 'react';
import styled from 'styled-components';
import { Flex, Modal } from 'ming-ui/antd-components';

const Code = styled.pre`
  margin: 0;
  padding: 12px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  background: var(--color-background-secondary);
  border-radius: 6px;
`;

const CommandGuide = ({ onCancel }) => (
  <Modal open title={_l('命令行部署')} footer={null} onCancel={onCancel} width={620}>
    <Flex vertical gap={12}>
      <span className="textSecondary">
        {_l('将构建后的静态网站通过命令行发布，也可由 AI 编程助手或 CI/CD 流水线执行。')}
      </span>
      <strong>{_l('1. 准备网站文件')}</strong>
      <span>{_l('将构建后的 HTML、CSS、JavaScript 等静态文件放入项目根目录的 public 文件夹。')}</span>
      <Code>{'public/\n  index.html\n  assets/'}</Code>
      <strong>{_l('2. 执行发布命令')}</strong>
      <span>
        {_l('先连接 AI 并完成安装、登录和项目关联。将占位符替换为实际值，同一份冻结包先预览，再确认发布到正式环境。')}
      </span>
      {['preview', 'production'].map(stage => (
        <Code key={stage}>
          {[
            'hap-compute release prepare --app <APP> --package <ZIP> --stage ' +
              stage +
              (stage === 'production' ? ' --confirm-publish' : '') +
              ' --idempotency-key <KEY>',
            'hap-compute release submit --app <APP> --operation <OPERATION> --package <ZIP> --sha256 <SHA> --incarnation <INSTANCE> --idempotency-key <KEY>',
            'hap-compute release activate --app <APP> --operation <OPERATION> --incarnation <INSTANCE> --idempotency-key <KEY>',
          ].join('\n')}
        </Code>
      ))}
      <strong>{_l('3. 查看部署结果')}</strong>
      <span>{_l('部署完成后，可在网站应用中打开访问地址、查看部署记录。')}</span>
    </Flex>
  </Modal>
);

export default CommandGuide;
