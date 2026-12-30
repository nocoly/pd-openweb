import React, { useId, useState } from 'react';
import { Icon } from 'ming-ui';
import {
  Alert,
  Badge,
  Button,
  Cascader,
  Checkbox,
  Col,
  DatePicker,
  DateRangePicker,
  Drawer,
  Dropdown,
  Flex,
  Input,
  InputNumber,
  Modal,
  MultiSegmented,
  Notification,
  Pagination,
  Popconfirm,
  Popover,
  Progress,
  Radio,
  Rate,
  Row,
  Segmented,
  Select,
  Skeleton,
  Slider,
  Space,
  Steps,
  Switch,
  Table,
  Tabs,
  Tag,
  TimePicker,
  TimeRangePicker,
  Tooltip,
} from 'ming-ui/antd-components';

function ButtonExample() {
  const [size, setSize] = useState('middle');
  const [disabled, setDisabled] = useState(false);
  const variants = [
    { value: 'solid', label: _l('实心') },
    { value: 'filled', label: _l('浅色填充') },
    { value: 'outlined', label: _l('描边') },
    { value: 'dashed', label: _l('虚线描边') },
    { value: 'text', label: _l('文字') },
    { value: 'textBordered', label: _l('带边框文字（主色）') },
    { value: 'link', label: _l('链接') },
  ];
  return (
    <Flex vertical align="center" gap={14}>
      <Flex wrap justify="center" gap={8}>
        {variants.map(({ value, label }) => (
          <Button key={value} color="primary" variant={value} size={size} disabled={disabled}>
            {label}
          </Button>
        ))}
      </Flex>
      <Flex wrap justify="center" gap={8}>
        <Button size={size} disabled={disabled}>
          {_l('默认按钮')}
        </Button>
        <Button color="default" variant="textBordered" size={size} disabled={disabled}>
          {_l('无主题色按钮')}
        </Button>
        <Button wide size={size} disabled={disabled}>
          {_l('加宽按钮')}
        </Button>
      </Flex>
      <Space wrap>
        <Segmented
          size="small"
          aria-label={_l('按钮尺寸')}
          value={size}
          onChange={setSize}
          options={[
            { value: 'small', label: _l('小') },
            { value: 'middle', label: _l('中') },
            { value: 'large', label: _l('大') },
          ]}
        />
        <Checkbox checked={disabled} onChange={event => setDisabled(event.target.checked)}>
          {_l('禁用')}
        </Checkbox>
      </Space>
    </Flex>
  );
}

function FieldVariants({ children }) {
  const id = useId();
  const variants = [
    { value: 'outlined', label: _l('描边') },
    { value: 'filled', label: _l('填充') },
    { value: 'underlined', label: _l('下划线') },
    { value: 'borderless', label: _l('无边框') },
  ];

  return (
    <Row gutter={[12, 8]}>
      {variants.map(({ value, label }) => (
        <Col key={value} span={12}>
          <Flex vertical gap={4}>
            <label htmlFor={`${id}-${value}`}>{label}</label>
            {children({ id: `${id}-${value}`, variant: value })}
          </Flex>
        </Col>
      ))}
    </Row>
  );
}

function InputExample() {
  const [radius, setRadius] = useState(false);
  const [disabled, setDisabled] = useState(false);
  return (
    <Flex vertical gap={12} className="w100">
      <FieldVariants>
        {props => <Input {...props} radius={radius} disabled={disabled} allowClear placeholder={_l('输入名称')} />}
      </FieldVariants>
      <Flex justify="center" wrap gap={12}>
        <Checkbox checked={radius} onChange={event => setRadius(event.target.checked)}>
          {_l('圆角')}
        </Checkbox>
        <Checkbox checked={disabled} onChange={event => setDisabled(event.target.checked)}>
          {_l('禁用')}
        </Checkbox>
      </Flex>
    </Flex>
  );
}

function SelectExample({ options }) {
  const [mode, setMode] = useState('single');
  const [disabled, setDisabled] = useState(false);
  const multiple = mode === 'multiple';
  return (
    <Flex vertical gap={12} className="w100">
      <FieldVariants>
        {props => (
          <Select
            {...props}
            key={mode}
            mode={multiple ? 'multiple' : undefined}
            defaultValue={multiple ? ['draft', 'review'] : undefined}
            options={options}
            placeholder={_l('选择状态')}
            allowClear
            disabled={disabled}
          />
        )}
      </FieldVariants>
      <Flex justify="center" align="center" wrap gap={12}>
        <Segmented
          size="small"
          aria-label={_l('选择模式')}
          value={mode}
          onChange={setMode}
          options={[
            { value: 'single', label: _l('单选') },
            { value: 'multiple', label: _l('多选') },
          ]}
        />
        <Checkbox checked={disabled} onChange={event => setDisabled(event.target.checked)}>
          {_l('禁用')}
        </Checkbox>
      </Flex>
    </Flex>
  );
}

function CascaderExample() {
  const [value, setValue] = useState([]);
  return (
    <Cascader
      className="sampleField"
      placeholder={_l('选择团队')}
      value={value}
      onChange={setValue}
      options={[
        {
          value: 'design',
          label: _l('设计'),
          children: [
            { value: 'product', label: _l('产品设计'), isLeaf: true },
            { value: 'visual', label: _l('视觉设计'), isLeaf: true },
          ],
        },
        {
          value: 'engineering',
          label: _l('研发'),
          children: [
            { value: 'frontend', label: _l('前端'), isLeaf: true },
            { value: 'backend', label: _l('后端'), isLeaf: true },
          ],
        },
      ]}
    />
  );
}

function MultiSegmentedExample() {
  const [value, setValue] = useState(['bold']);
  return (
    <MultiSegmented
      value={value}
      onChange={(key, selected) =>
        setValue(current => (selected ? [...current, key] : current.filter(item => item !== key)))
      }
      options={[
        { value: 'bold', label: _l('加粗') },
        { value: 'italic', label: _l('斜体') },
        { value: 'underline', label: _l('下划线') },
      ]}
    />
  );
}

function RateExample() {
  const [score, setScore] = useState(3);
  return <Rate score={score} callback={setScore} />;
}

function DropdownExample() {
  const [sort, setSort] = useState('updated');
  const items = [
    { key: 'updated', label: _l('最近更新') },
    { key: 'created', label: _l('最近创建') },
    {
      key: 'name',
      label: _l('按名称排序'),
      children: [
        { key: 'name-asc', label: _l('升序') },
        { key: 'name-desc', label: _l('降序') },
      ],
    },
  ];
  return (
    <Dropdown
      trigger={['click']}
      menu={{ items, selectable: true, selectedKeys: [sort], onClick: ({ key }) => setSort(key) }}
    >
      <Button type="text" aria-label={_l('更多操作')} icon={<Icon icon="more_horiz" />} />
    </Dropdown>
  );
}

function StepsExample() {
  const [current, setCurrent] = useState(1);
  return (
    <Steps
      size="small"
      responsive={false}
      current={current}
      onChange={setCurrent}
      items={[{ title: _l('草稿') }, { title: _l('评审') }, { title: _l('发布') }]}
    />
  );
}

function ModalExample() {
  const [modal, holder] = Modal.useModal();
  return (
    <>
      {holder}
      <Button
        onClick={() =>
          modal.confirm({
            title: _l('发布此版本？'),
            content: _l('这是一个发布确认示例。'),
            okText: _l('发布'),
            cancelText: _l('取消'),
          })
        }
      >
        {_l('打开对话框')}
      </Button>
    </>
  );
}

function DrawerExample() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>{_l('打开抽屉')}</Button>
      <Drawer open={open} onClose={() => setOpen(false)} title={_l('显示设置')}>
        <Flex align="center" justify="space-between">
          <span>{_l('显示字段名称')}</span>
          <Switch defaultChecked aria-label={_l('显示字段名称')} />
        </Flex>
      </Drawer>
    </>
  );
}

export function getExamples() {
  const statusOptions = [
    { value: 'draft', label: _l('草稿') },
    { value: 'review', label: _l('评审中') },
    { value: 'published', label: _l('已发布') },
  ];

  return [
    { name: 'Button', title: _l('按钮'), category: 'actions', preview: <ButtonExample /> },
    { name: 'Input', title: _l('文本输入框'), category: 'input', preview: <InputExample /> },
    { name: 'Select', title: _l('下拉选择'), category: 'input', preview: <SelectExample options={statusOptions} /> },
    {
      name: 'Switch',
      title: _l('开关'),
      category: 'input',
      preview: (
        <Space size={16}>
          <Switch defaultChecked aria-label={_l('常规开关')} />
          <Switch size="mini" aria-label={_l('迷你开关')} />
          <Switch disabled aria-label={_l('禁用开关')} />
        </Space>
      ),
    },
    {
      name: 'Checkbox',
      title: _l('复选框'),
      category: 'input',
      preview: (
        <Space wrap>
          <Checkbox defaultChecked>{_l('设计')}</Checkbox>
          <Checkbox>{_l('研发')}</Checkbox>
          <Checkbox disabled>{_l('归档')}</Checkbox>
        </Space>
      ),
    },
    {
      name: 'Radio',
      title: _l('单选框'),
      category: 'input',
      preview: <Radio.Group defaultValue="draft" options={statusOptions} />,
    },
    {
      name: 'Segmented',
      title: _l('分段选择'),
      category: 'actions',
      preview: <Segmented options={[_l('日'), _l('周'), _l('月')]} defaultValue={_l('周')} />,
    },
    { name: 'MultiSegmented', title: _l('多选分段器'), category: 'input', preview: <MultiSegmentedExample /> },
    { name: 'Dropdown', title: _l('下拉菜单'), category: 'actions', preview: <DropdownExample /> },
    {
      name: 'InputNumber',
      title: _l('数字输入框'),
      category: 'input',
      preview: <InputNumber aria-label={_l('数量')} min={0} defaultValue={12} />,
    },
    { name: 'Cascader', title: _l('级联选择'), category: 'input', preview: <CascaderExample /> },
    { name: 'Rate', title: _l('评分'), category: 'input', preview: <RateExample /> },
    {
      name: 'DatePicker',
      title: _l('日期选择'),
      category: 'input',
      preview: <DatePicker className="sampleField" placeholder={_l('选择日期')} />,
    },
    {
      name: 'DateRangePicker',
      title: _l('日期范围'),
      category: 'input',
      preview: (
        <Flex vertical gap={12}>
          <DateRangePicker className="sampleField" placeholder={[_l('开始日期'), _l('结束日期')]} />
          <Flex vertical gap={4}>
            <span>
              {_l('日期和时间')} <code>HH:ss</code>
            </span>
            <DateRangePicker
              className="sampleField"
              showTime={{ format: 'HH:ss' }}
              format="YYYY-MM-DD HH:ss"
              placeholder={[_l('开始日期时间'), _l('结束日期时间')]}
            />
          </Flex>
        </Flex>
      ),
    },
    {
      name: 'TimePicker',
      title: _l('时间选择'),
      category: 'input',
      preview: <TimePicker className="sampleField" format="HH:mm" placeholder={_l('选择时间')} />,
    },
    {
      name: 'TimeRangePicker',
      title: _l('时间范围'),
      category: 'input',
      preview: (
        <TimeRangePicker className="sampleField" format="HH:mm" placeholder={[_l('开始时间'), _l('结束时间')]} />
      ),
    },
    {
      name: 'Slider',
      title: _l('滑动输入条'),
      category: 'input',
      preview: (
        <div className="sampleField">
          <Slider range defaultValue={[25, 70]} />
        </div>
      ),
    },
    {
      name: 'Pagination',
      title: _l('分页'),
      category: 'actions',
      preview: <Pagination size="small" total={50} defaultCurrent={2} showSizeChanger={false} />,
    },
    { name: 'Steps', title: _l('步骤条'), category: 'actions', preview: <StepsExample /> },
    {
      name: 'Tabs',
      title: _l('标签页'),
      category: 'actions',
      preview: (
        <Tabs
          className="sampleField"
          size="small"
          items={[
            { key: 'overview', label: _l('概览'), children: _l('本次评审的设计稿') },
            { key: 'history', label: _l('历史版本'), children: _l('初稿已归档') },
          ]}
        />
      ),
    },
    {
      name: 'Table',
      title: _l('表格'),
      category: 'display',
      preview: (
        <Table
          className="sampleField"
          size="small"
          pagination={false}
          columns={[
            { title: _l('名称'), dataIndex: 'name' },
            { title: _l('状态'), dataIndex: 'status' },
          ]}
          dataSource={[
            { key: 'flow', name: _l('交互流程'), status: _l('已发布') },
            { key: 'prototype', name: _l('页面原型'), status: _l('评审中') },
          ]}
        />
      ),
    },
    {
      name: 'Badge',
      title: _l('徽标'),
      category: 'display',
      preview: (
        <Space wrap size={16}>
          <Badge status="default" text={_l('离线')} />
          <Badge status="success" text={_l('在线')} />
        </Space>
      ),
    },
    {
      name: 'Tag',
      title: _l('标签'),
      category: 'display',
      preview: (
        <Space wrap>
          <Tag>{_l('草稿')}</Tag>
          <Tag color="processing">{_l('评审中')}</Tag>
          <Tag color="success">{_l('已发布')}</Tag>
        </Space>
      ),
    },
    {
      name: 'Progress',
      title: _l('进度条'),
      category: 'display',
      preview: (
        <Flex vertical gap={8} className="sampleField">
          <Progress percent={64} />
          <Progress percent={100} />
        </Flex>
      ),
    },
    {
      name: 'Skeleton',
      title: _l('骨架屏'),
      category: 'display',
      preview: (
        <div className="sampleField">
          <Skeleton active avatar paragraph={{ rows: 1 }} />
        </div>
      ),
    },
    {
      name: 'Tooltip',
      title: _l('文字提示'),
      category: 'feedback',
      preview: (
        <Tooltip title={_l('编辑名称')} trigger={['hover', 'focus']}>
          <Button icon={<Icon icon="edit" />}>{_l('悬停查看')}</Button>
        </Tooltip>
      ),
    },
    {
      name: 'Popover',
      title: _l('气泡卡片'),
      category: 'feedback',
      preview: (
        <Space wrap>
          <Popover trigger="click" title={_l('版本说明')} content={_l('新增日期范围和时间范围选择。')}>
            <Button>{_l('查看说明')}</Button>
          </Popover>
          <Popover arrow trigger="click" title={_l('版本说明')} content={_l('新增日期范围和时间范围选择。')}>
            <Button>{_l('带箭头')}</Button>
          </Popover>
        </Space>
      ),
    },
    {
      name: 'Popconfirm',
      title: _l('气泡确认框'),
      category: 'feedback',
      preview: (
        <Space wrap>
          <Popconfirm
            title={_l('确定执行此操作吗？')}
            okText={_l('确认')}
            cancelText={_l('取消')}
            onConfirm={() => alert(_l('已确认'))}
            onCancel={() => alert(_l('已取消'))}
          >
            <Button>{_l('打开气泡确认框')}</Button>
          </Popconfirm>
          <Popconfirm
            arrow
            title={_l('确定执行此操作吗？')}
            okText={_l('确认')}
            cancelText={_l('取消')}
            onConfirm={() => alert(_l('已确认'))}
            onCancel={() => alert(_l('已取消'))}
          >
            <Button>{_l('带箭头')}</Button>
          </Popconfirm>
          <Popconfirm
            title={_l('确认操作')}
            description={_l('确定执行此操作吗？')}
            okText={_l('确认')}
            cancelText={_l('取消')}
            onConfirm={() => alert(_l('已确认'))}
            onCancel={() => alert(_l('已取消'))}
          >
            <Button>{_l('带标题')}</Button>
          </Popconfirm>
        </Space>
      ),
    },
    { name: 'Modal', title: _l('对话框'), category: 'feedback', preview: <ModalExample /> },
    { name: 'Drawer', title: _l('抽屉'), category: 'feedback', preview: <DrawerExample /> },
    {
      name: 'Alert',
      title: _l('警告提示'),
      category: 'feedback',
      preview: (
        <Flex vertical gap={8} className="sampleField">
          <Alert type="success" showIcon title={_l('操作成功')} />
          <Alert type="info" showIcon title={_l('有新的组件示例可供查看。')} />
          <Alert type="warning" showIcon title={_l('还有内容待确认')} />
          <Alert type="error" showIcon title={_l('操作失败')} />
        </Flex>
      ),
    },
    {
      name: 'Notification',
      title: _l('通知提醒'),
      category: 'feedback',
      preview: (
        <Space wrap>
          <Button
            onClick={() =>
              Notification.success({ title: _l('预览已就绪'), description: _l('你可以继续查看其他组件。') })
            }
          >
            {_l('成功')}
          </Button>
          <Button
            onClick={() => Notification.info({ title: _l('版本更新'), description: _l('有新的组件示例可供查看。') })}
          >
            {_l('信息')}
          </Button>
          <Button
            onClick={() =>
              Notification.warning({ title: _l('还有内容待确认'), description: _l('请检查后再继续操作。') })
            }
          >
            {_l('警告')}
          </Button>
          <Button onClick={() => Notification.error({ title: _l('操作失败'), description: _l('请稍后重试。') })}>
            {_l('错误')}
          </Button>
        </Space>
      ),
    },
  ];
}
