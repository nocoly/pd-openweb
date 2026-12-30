import React from 'react';
import _ from 'lodash';
import styled from 'styled-components';
import { v4 as uuid } from 'uuid';
import { Icon } from 'ming-ui';
import { Button, Flex, Input, Select } from 'ming-ui/antd-components';
import { getLinkParams, getParamNameError, SOURCE_FIELD_KEYS } from '../../linkParams';
import AddControlDialog from '../components/AddControlDialog';
import SourceKeys from '../components/SourceKeys';
import SectionTitle from './SectionTitle';

const Wrap = styled.div`
  fieldset[disabled] {
    pointer-events: none;
  }
  .section + .section {
    border-top: 1px solid var(--color-border-primary);
  }
  .description {
    color: var(--color-text-secondary);
    line-height: 1.7;
  }
  .field {
    flex: 1;
    min-width: 0;
  }
  .addButton {
    align-self: flex-start;
    padding-inline: 0;
  }
  .paramNumber {
    width: 24px;
    flex-shrink: 0;
    text-align: center;
  }
  .paramDelete {
    width: 24px;
    padding: 0;
    display: none;
  }
  .paramRow:hover .paramDelete,
  .paramRow:focus-within .paramDelete {
    display: inline-flex;
  }
  .paramRow:hover .paramIndex,
  .paramRow:focus-within .paramIndex {
    display: none;
  }
  .rowError {
    padding-inline-start: 32px;
  }
  .fieldSelect {
    width: 100%;
  }
  .deviceName {
    background: var(--color-background-tertiary);
    padding: 9px 12px;
    border-radius: 4px;
  }
  .error {
    color: var(--color-error);
    font-size: 12px;
  }
`;

const getDeviceFields = () => [
  { key: 'ipControlId', name: _l('IP地址') },
  { key: 'browserControlId', name: _l('浏览器') },
  { key: 'deviceControlId', name: _l('设备') },
  { key: 'systemControlId', name: _l('系统') },
];

export default class ExtensionSettings extends React.Component {
  constructor(props) {
    super(props);
    const channels = (props.settings.extends || []).map(value => ({ id: uuid(), value }));
    const params = getLinkParams(props.settings.extendDatas).map(item => ({ ...item, id: uuid() }));
    this.saved = { settings: props.settings, channels, params };
    this.state = {
      channels,
      params,
      fields: _.pick(props.settings, SOURCE_FIELD_KEYS),
      folded: {},
      errors: {},
      addField: null,
      leaving: false,
    };
    this.queue = Promise.resolve();
    this.queued = new Map();
  }

  componentWillUnmount() {
    this.unmounted = true;
  }

  // 所有扩展配置共用串行队列；每项操作执行时才合并上次成功结果。
  enqueue = (key, signature, change, rollback) => {
    if (this.queued.get(key)?.signature === signature) return;
    const job = { signature };
    this.queued.set(key, job);
    this.queue = this.queue.then(async () => {
      try {
        const previous = this.saved;
        const next = change(previous);

        if (!next) {
          if (!this.unmounted) rollback();
          return;
        }

        const settings = {
          ...next.settings,
          extends: next.channels.map(item => item.value),
          extendDatas: {
            ...next.settings.extendDatas,
            linkParams: JSON.stringify(next.params.map(item => _.pick(item, ['name', 'controlId']))),
          },
        };

        const oldIds = SOURCE_FIELD_KEYS.map(field => previous.settings[field]).concat(
          previous.params.map(item => item.controlId),
        );
        const newIds = SOURCE_FIELD_KEYS.map(field => settings[field]).concat(next.params.map(item => item.controlId));
        const removed = oldIds.filter(id => id && !newIds.includes(id));

        // 先持久化旧字段的隐藏状态，再解除映射，避免保存失败时意外暴露字段。
        if (removed.length && (await this.props.hideControl(removed)) === false) {
          if (!this.unmounted) rollback();
          return;
        }

        if (await this.props.updateSettings(settings)) {
          this.saved = { ...next, settings };
          this.props.onSaved(settings);
          if (!this.unmounted) this.forceUpdate();
        } else if (!this.unmounted) {
          rollback();
        }
      } catch {
        if (!this.unmounted) rollback();
      } finally {
        // 同一行可能连续入队，只在该行最后一项完成时移除等待标记。
        if (this.queued.get(key) === job) this.queued.delete(key);
      }
    });
  };

  setRow = (list, id, value, cb) => {
    if (this.leaving) return;
    return new Promise(resolve =>
      this.setState(
        state => ({
          [list]: state[list].map(row => (row.id === id ? { ...row, ...value } : row)),
          errors: { ...state.errors, [id]: '' },
        }),
        () => {
          if (cb) cb();
          resolve();
        },
      ),
    );
  };

  getParamError = row => {
    const { originalControls } = this.props;
    const nameError = getParamNameError(row.name);
    if (nameError) return nameError;
    if (!row.controlId) return '';
    if (!originalControls.some(item => item.controlId === row.controlId && item.type === 2)) {
      return _l('字段已删除或类型不支持');
    }

    // 编辑中的名称和仍生效的名称都参与冲突校验。
    const others = this.state.params.concat(this.saved.params).filter(item => item.id !== row.id);
    if (others.some(item => item.name === row.name)) return _l('参数名称已存在');
    if (this.getOccupiedIds(row.id).includes(row.controlId)) return _l('该字段已被其他参数使用');
    return '';
  };

  getOccupiedIds = (current, savedOnly = false) => {
    const { settings } = this.props;
    return [
      ...SOURCE_FIELD_KEYS.filter(key => key !== current).flatMap(key => [
        ...(savedOnly ? [] : [this.state.fields[key]]),
        this.saved.settings[key],
      ]),
      ...Object.values(settings.weChatSetting?.fieldMaps || {}),
      ...(settings.boundControlIds || []),
      ...(savedOnly ? this.saved.params : this.state.params.concat(this.saved.params))
        .filter(row => row.id !== current)
        .map(row => row.controlId),
    ];
  };

  commitRow = (list, id) => {
    if (this.leaving) return;
    const row = this.state[list].find(item => item.id === id);
    if (!row) return;
    const error = list === 'params' ? this.getParamError(row) : !row.value.trim() ? _l('渠道值不能为空') : '';
    this.setState(state => ({ errors: { ...state.errors, [id]: error } }));
    if (
      error ||
      (list === 'params' && !row.controlId) ||
      (!this.queued.has(id) &&
        _.isEqual(
          this.saved[list].find(item => item.id === id),
          row,
        ))
    )
      return;
    this.enqueue(
      id,
      JSON.stringify(row),
      saved => {
        if (
          list === 'params' &&
          (saved.params.some(item => item.id !== id && item.name === row.name) ||
            this.getOccupiedIds(id, true).includes(row.controlId))
        )
          return null;
        const previous = saved[list].find(item => item.id === id);
        const rows = previous ? saved[list].map(item => (item.id === id ? row : item)) : saved[list].concat(row);
        return {
          ...saved,
          [list]: rows,
        };
      },
      () =>
        this.setState(state => ({
          [list]: state[list].flatMap(item =>
            item === row ? this.saved[list].find(saved => saved.id === id) || [] : item,
          ),
        })),
    );
  };

  // 在队列执行时判断最后一个同名渠道，确保外观清理和删除一起保存、失败一起回滚。
  removeRow = (list, row) => {
    if (this.leaving) return;
    const index = this.state[list].findIndex(item => item.id === row.id);
    this.setState(state => ({ [list]: state[list].filter(item => item.id !== row.id) }));
    if (!this.saved[list].some(item => item.id === row.id) && !this.queued.has(row.id)) return;
    this.enqueue(
      row.id,
      'delete',
      saved => {
        const next = { ...saved, [list]: saved[list].filter(item => item.id !== row.id) };
        if (list !== 'channels') return next;
        const key = saved.channels.find(item => item.id === row.id)?.value;
        if (!key || next.channels.some(item => item.value === key)) return next;

        return {
          ...next,
          settings: {
            ...saved.settings,
            extendDatas: {
              ...saved.settings.extendDatas,
              pageConfigs: JSON.stringify(
                safeParse(saved.settings.extendDatas?.pageConfigs, 'array').filter(config => config.key !== key),
              ),
            },
          },
        };
      },
      () =>
        this.setState(state => {
          const restored = this.saved[list].find(item => item.id === row.id);
          return restored ? { [list]: [...state[list].slice(0, index), restored, ...state[list].slice(index)] } : {};
        }),
    );
  };

  changeField = (key, value) => {
    if (this.leaving) return;
    this.setState(state => ({ fields: { ...state.fields, [key]: value } }));
    this.enqueue(
      key,
      value,
      saved =>
        value && this.getOccupiedIds(key, true).includes(value)
          ? null
          : { ...saved, settings: { ...saved.settings, [key]: value } },
      () => {
        this.setState(state =>
          state.fields[key] === value
            ? {
                fields: { ...state.fields, [key]: this.saved.settings[key] || '' },
              }
            : {},
        );
      },
    );
  };

  saveAppearance = (_data, { key, value }) => {
    if (this.leaving) return;
    // 执行时合并修改并比较最新成功结果，跳过未变化的配置，保留在途改回原值的操作。
    this.enqueue(
      'appearance',
      JSON.stringify({ key, value }),
      saved => {
        if (!saved.channels.some(row => row.value === key)) return null;
        const configs = safeParse(saved.settings.extendDatas?.pageConfigs, 'array');
        // 首项是默认外观，仅在首次设置渠道外观时补齐。
        if (!configs.length) configs.push({ key: '' });
        const pageConfigs = configs.some(item => item.key === key)
          ? configs.map(item => (item.key === key ? { ...item, ...value } : item))
          : configs.concat({ ...configs[0], ...value, key });
        if (_.isEqual(pageConfigs, configs)) return null;

        return {
          ...saved,
          settings: {
            ...saved.settings,
            extendDatas: {
              ...saved.settings.extendDatas,
              pageConfigs: JSON.stringify(pageConfigs),
            },
          },
        };
      },
      () => this.forceUpdate(),
    );
  };

  // 离开时补交有效草稿；无效草稿随组件卸载丢弃，等待失败请求结束也可正常离开。
  finish = async onLeave => {
    if (this.finishing) return;
    this.finishing = true;
    if (this.creatingField) {
      this.setState({ leaving: true });
      await this.creatingField;
    }

    this.state.channels.forEach(row => this.commitRow('channels', row.id));
    this.state.params.forEach(row => this.commitRow('params', row.id));
    this.leaving = true;
    if (this.queued.size) {
      this.setState({ leaving: true });
      await this.queue;
    }

    onLeave();
  };

  createField = (name, onChange) => {
    if (this.creatingField) return;
    this.creatingField = Promise.resolve(
      this.props.addWorksheetControl(name, control => {
        if (!this.unmounted) return onChange(control.controlId);
      }),
    ).finally(() => {
      this.creatingField = null;
    });
  };

  renderSelect = (key, value, onChange) => {
    const occupied = this.getOccupiedIds(key);
    const options = this.props.originalControls
      .filter(item => item.type === 2 && (!occupied.includes(item.controlId) || item.controlId === value))
      .map(item => ({ label: item.controlName, value: item.controlId }));

    if (value && !options.some(item => item.value === value)) {
      options.push({ value, label: _l('字段已删除或类型不支持'), disabled: true });
    }

    options.push({
      value: 'add',
      style: { borderTop: '1px solid var(--color-border-primary)', height: 36 },
      label: (
        <Flex align="center" gap={5} className="colorPrimary">
          <Icon icon="plus" />
          {_l('新建文本字段')}
        </Flex>
      ),
    });
    return (
      <Select
        className="fieldSelect"
        placeholder={_l('请选择')}
        value={value || null}
        allowClear={Boolean(value)}
        options={options}
        onChange={next => (next === 'add' ? this.setState({ addField: { onChange } }) : onChange(next || ''))}
      />
    );
  };

  renderSection = (key, title, children) => (
    <Flex vertical className="section">
      <SectionTitle
        className="mBottom12"
        title={title}
        isFolded={this.state.folded[key]}
        onClick={() => this.setState(state => ({ folded: { ...state.folded, [key]: !state.folded[key] } }))}
      />
      {!this.state.folded[key] && children}
    </Flex>
  );

  render() {
    const { channels, params, fields, errors, addField, leaving } = this.state;
    return (
      <Wrap>
        <fieldset disabled={leaving} style={{ border: 0, padding: 0, minWidth: 0 }}>
          <Flex vertical gap={24}>
            {this.renderSection(
              'channels',
              _l('来源渠道'),
              <Flex vertical gap={16}>
                <div className="description">
                  {_l(
                    '用于区分表单数据来自哪个渠道，如微信、微博等；选择字段后，可为不同渠道生成专属链接，用户通过链接提交表单时自动记录对应渠道。',
                  )}
                </div>
                <div className="Bold">{_l('记录到字段')}</div>
                {this.renderSelect('extendSourceId', fields.extendSourceId, value =>
                  this.changeField('extendSourceId', value),
                )}
                <div className="Bold">{_l('渠道链接')}</div>
                <SourceKeys
                  rows={channels.map(row => ({
                    ...row,
                    savedValue: this.saved.channels.find(item => item.id === row.id)?.value,
                  }))}
                  errors={errors}
                  url={this.props.shareUrl}
                  pageConfigs={this.saved.settings.extendDatas?.pageConfigs}
                  onChange={(id, value) => this.setRow('channels', id, { value })}
                  onCommit={id => this.commitRow('channels', id)}
                  onDelete={row => this.removeRow('channels', row)}
                  handleUpdateExpandDatas={this.saveAppearance}
                />
                <Button
                  type="link"
                  className="addButton"
                  icon={<Icon icon="plus" />}
                  onClick={() =>
                    this.setState(state => ({ channels: state.channels.concat({ id: uuid(), value: '' }) }))
                  }
                >
                  {_l('添加渠道')}
                </Button>
              </Flex>,
            )}
            {this.renderSection(
              'params',
              _l('自定义链接参数'),
              <Flex vertical gap={16}>
                <div className="description">
                  {_l(
                    '在表单链接中传入自定义信息，例如客户类型、活动名称等，这些信息会自动记录到指定字段，映射字段在表单中隐藏。渠道信息无需在这里重复配置。参数名称需以英文字母开头，仅支持字母、数字和下划线。',
                  )}
                </div>
                {params.map((row, index) => (
                  <Flex vertical gap={4} key={row.id}>
                    <Flex align="center" gap={8} className="paramRow">
                      <div className="paramNumber">
                        <span className="paramIndex">{index + 1}</span>
                        <Button
                          type="text"
                          className="paramDelete"
                          aria-label={_l('删除参数')}
                          icon={<Icon icon="trash" />}
                          onClick={() => this.removeRow('params', row)}
                        />
                      </div>
                      <Flex align="center" gap={16} className="field">
                        <div className="field">
                          <Input
                            placeholder={_l('输入参数名称')}
                            value={row.name}
                            status={errors[row.id] ? 'error' : undefined}
                            onChange={event => this.setRow('params', row.id, { name: event.target.value })}
                            onBlur={() => this.commitRow('params', row.id)}
                            onPressEnter={() => this.commitRow('params', row.id)}
                          />
                        </div>
                        <Icon icon="arrow_forward" className="Font16 colorPrimary" />
                        <div className="field">
                          {this.renderSelect(row.id, row.controlId, controlId =>
                            this.setRow('params', row.id, { controlId }, () => this.commitRow('params', row.id)),
                          )}
                        </div>
                      </Flex>
                    </Flex>
                    {errors[row.id] && <div className="error rowError">{errors[row.id]}</div>}
                  </Flex>
                ))}
                <Button
                  type="link"
                  className="addButton"
                  icon={<Icon icon="plus" />}
                  onClick={() =>
                    this.setState(state => ({ params: state.params.concat({ id: uuid(), name: '', controlId: '' }) }))
                  }
                >
                  {_l('添加参数')}
                </Button>
              </Flex>,
            )}
            {this.renderSection(
              'devices',
              _l('设备信息'),
              <Flex vertical gap={16}>
                <div className="description">
                  {_l('将用户填写表单时的IP地址、浏览器、填写设备、操作系统记录到工作表字段中（文本字段）。')}
                </div>
                {getDeviceFields().map(item => (
                  <Flex key={item.key} align="center" gap={16}>
                    <div className="field">
                      <div className="deviceName">{item.name}</div>
                    </div>
                    <Icon icon="arrow_forward" className="Font16 colorPrimary" />
                    <div className="field">
                      {this.renderSelect(item.key, fields[item.key], value => this.changeField(item.key, value))}
                    </div>
                  </Flex>
                ))}
              </Flex>,
            )}
          </Flex>
        </fieldset>
        {addField && (
          <AddControlDialog
            defaultText=""
            onClose={() => this.setState({ addField: null })}
            onOk={name => this.createField(name, addField.onChange)}
          />
        )}
      </Wrap>
    );
  }
}
