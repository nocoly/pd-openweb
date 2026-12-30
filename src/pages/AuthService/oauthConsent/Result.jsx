import React from 'react';
import cx from 'classnames';
import { ShieldAlert } from 'lucide-react';
import { Icon, LoadDiv } from 'ming-ui';
import { Flex } from 'ming-ui/antd-components';
import { ResultCard, ResultWrap } from './style';

export default function Result({ status, appInfo }) {
  // 在渲染时生成静态文案，语言包就绪后可以重新翻译。
  const results = {
    authorizing: { title: _l('正在授权'), desc: _l('正在确认本次授权，请稍候。'), kind: 'loading' },
    success: { title: _l('授权成功'), desc: _l('你已允许此应用使用本次确认的权限。'), kind: 'success', icon: 'done' },
    failure: { title: _l('授权失败'), desc: _l('本次授权未能完成。'), kind: 'error', icon: 'close' },
    invalid: {
      title: _l('无法访问此应用'),
      desc: _l('授权链接无效，或应用不存在。'),
      note: _l('请检查链接，或返回原应用重新发起授权。'),
      kind: 'error',
      icon: 'close',
    },
    unavailable: { title: _l('无法访问此应用'), desc: _l('此应用当前不可用。'), kind: 'error', icon: 'close' },
    ipBlocked: {
      title: _l('无法访问此应用'),
      desc: _l('当前 IP 不在此应用的授权白名单内。'),
      kind: 'warning',
      icon: 'lock',
    },
    memberScopeForbidden: {
      title: _l('无法授权'),
      desc: _l('当前账号不是组织成员或不在允许授权的人员范围内。'),
      kind: 'warning',
    },
    orgAuthForbidden: {
      title: _l('无法授权'),
      desc: _l('组织管理员不允许授权此应用。'),
      kind: 'warning',
    },
    cancelled: { title: _l('已取消授权'), desc: _l('本次未向此应用授予权限。'), kind: 'cancelled', icon: 'block' },
  };
  const result = results[status];
  const showApp = status !== 'invalid' && !!appInfo?.name;
  return (
    <ResultWrap align="center" justify="center">
      <ResultCard vertical className={cx({ unidentified: status === 'invalid' })} aria-labelledby="result-title">
        {showApp && (
          <Flex component="header" align="center" gap={11} className="resultApp">
            {appInfo.iconUrl && <img src={appInfo.iconUrl} alt="" />}
            <span>{appInfo.name}</span>
          </Flex>
        )}
        <Flex vertical align="center" className="resultContent" role="status" aria-live="polite">
          <Flex align="center" justify="center" className={cx('stateOrb', result.kind)} aria-hidden="true">
            {status === 'authorizing' ? (
              <LoadDiv size="big" />
            ) : result.kind === 'warning' && !result.icon ? (
              <ShieldAlert size={38} />
            ) : (
              <Icon icon={result.icon} />
            )}
          </Flex>
          <h1 id="result-title">{result.title}</h1>
          <p>
            {result.desc}
            {result.note && (
              <>
                <br />
                {result.note}
              </>
            )}
          </p>
        </Flex>
      </ResultCard>
    </ResultWrap>
  );
}
