import React, { useState } from 'react';
import { Button, Col, Empty, Flex, Row } from 'ming-ui/antd-components';

function getCategories() {
  return [
    { key: 'all', label: _l('全部组件') },
    { key: 'actions', label: _l('操作与导航') },
    { key: 'input', label: _l('数据录入') },
    { key: 'display', label: _l('数据展示') },
    { key: 'feedback', label: _l('浮层与反馈') },
  ];
}

export default function ExampleCatalog({ examples, query, onClearSearch }) {
  const [category, setCategory] = useState('all');
  const categories = getCategories();
  const keyword = query.trim().toLowerCase();
  const matches = examples.filter(item => (item.title + ' ' + item.name).toLowerCase().includes(keyword));
  const visible = category === 'all' ? matches : matches.filter(item => item.category === category);

  return (
    <>
      <Flex className="filters" role="group" aria-label={_l('组件分类')} wrap gap={6}>
        {categories.map(({ key, label }) => (
          <Button
            key={key}
            aria-pressed={key === category}
            onClick={() => setCategory(key)}
            type={key === category ? 'primary' : 'text'}
          >
            {label}
            <span className="count">
              {key === 'all' ? matches.length : matches.filter(item => item.category === key).length}
            </span>
          </Button>
        ))}
      </Flex>
      {visible.length ? (
        <Row gutter={[20, 20]}>
          {visible.map(({ name, title, preview }) => (
            <Col key={name} xs={24} md={12} xl={8}>
              <article>
                <Flex className="preview" align="center" justify="center">
                  {preview}
                </Flex>
                <Flex className="caption" align="baseline" justify="space-between" wrap gap={8}>
                  <h2>{title}</h2>
                  <code lang="en">{name}</code>
                </Flex>
              </article>
            </Col>
          ))}
        </Row>
      ) : (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={_l('没有找到匹配的组件')}>
          <Button
            onClick={() => {
              onClearSearch();
              setCategory('all');
            }}
          >
            {_l('查看全部组件')}
          </Button>
        </Empty>
      )}
    </>
  );
}
