// 卡片错误边界：单张卡片渲染出错时只替换这张卡片，不拖垮整个对话面板。
// resetKey 变化（如卡片数据更新）时重新尝试渲染。
import React, { Component } from 'react';
import PropTypes from 'prop-types';
import styled from 'styled-components';
import { colors } from '../ui/tokens';

const Fallback = styled.div`
  margin: 8px 0;
  color: ${colors.textMuted};
  font-size: 13px;
`;

export default class BlockErrorBoundary extends Component {
  static propTypes = {
    type: PropTypes.string,
    resetKey: PropTypes.any,
    children: PropTypes.node,
  };

  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error(`[agent] 卡片 ${this.props.type || ''} 渲染失败`, error);
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) this.setState({ hasError: false });
  }

  render() {
    if (this.state.hasError) return <Fallback>{_l('卡片加载失败')}</Fallback>;
    return this.props.children;
  }
}
