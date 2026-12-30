import React, { useState } from 'react';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Button, Flex, Input } from 'ming-ui/antd-components';
import ShareUrl from 'worksheet/components/ShareUrl';
import { themes } from '../../enum';
import { getPageConfig } from '../../utils';
import AppearanceConfig from '../AppearanceConfig';

const Row = styled(Flex)`
  .number {
    width: 24px;
    flex-shrink: 0;
    text-align: center;
  }
  .delete {
    width: 24px;
    padding: 0;
    display: none;
  }
  &:hover .delete,
  &:focus-within .delete {
    display: inline-flex;
  }
  &:hover .index,
  &:focus-within .index {
    display: none;
  }
  .channelValue {
    width: 110px;
    flex-shrink: 0;
  }
  .channelUrl {
    flex: 1;
    min-width: 0;
    overflow: hidden;
  }
`;

export default function SourceKeys({
  rows,
  errors,
  url,
  pageConfigs = '[]',
  onChange,
  onCommit,
  onDelete,
  handleUpdateExpandDatas,
}) {
  const [openId, setOpenId] = useState();
  const active = rows.find(row => row.id === openId && row.savedValue);
  const config = active ? getPageConfig(pageConfigs, active.savedValue) : {};

  return (
    <Flex vertical gap={8}>
      {rows.map((row, index) => {
        const link = new URL(url, window.location.href);
        link.searchParams.set('source', row.savedValue || '');
        return (
          <Flex vertical gap={4} key={row.id}>
            <Row align="center" gap={8}>
              <div className="number">
                <span className="index">{index + 1}</span>
                <Button
                  type="text"
                  className="delete"
                  aria-label={_l('删除渠道')}
                  icon={<Icon icon="trash" />}
                  onClick={() => onDelete(row)}
                />
              </div>
              <Input
                className="channelValue"
                value={row.value}
                placeholder={_l('输入渠道值')}
                status={errors[row.id] ? 'error' : undefined}
                onChange={event => onChange(row.id, event.target.value)}
                onBlur={() => onCommit(row.id)}
                onPressEnter={() => onCommit(row.id)}
              />
              {row.savedValue ? (
                <ShareUrl className="channelUrl" url={link.toString()} />
              ) : (
                <div className="channelUrl textTertiary">{_l('请输入渠道值')}</div>
              )}
              <Button
                disabled={!row.savedValue}
                type="text"
                aria-label={_l('外观')}
                icon={<Icon icon="task-color" className="Font22" />}
                onClick={() => setOpenId(row.id)}
              />
            </Row>
            {errors[row.id] && <div className="error rowError">{errors[row.id]}</div>}
          </Flex>
        );
      })}
      {active && (
        <AppearanceConfig
          key={active.savedValue}
          pageConfigKey={active.savedValue}
          theme={config.themeBgColor || (themes[config.themeColor] || themes[4]).main}
          open
          pageConfigs={pageConfigs}
          saveExtendDatas={handleUpdateExpandDatas}
          onClose={() => setOpenId(undefined)}
        />
      )}
    </Flex>
  );
}
