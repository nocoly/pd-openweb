import React, { useEffect, useRef } from 'react';
import styled from 'styled-components';
import { Icon } from 'ming-ui';
import { Flex } from 'ming-ui/antd-components';
import { PRINT_TYPE } from './enum';
import img1 from './images/1x1.png';
import img2 from './images/1x2.png';
import img3 from './images/2x2.png';
import img4 from './images/2x5.png';
import img5 from './images/3x6.png';
import { DPI_MM } from './util';

const MIN_PREVIEW_ZOOM = 100;
const MAX_PREVIEW_ZOOM = 300;
const PREVIEW_ZOOM_STEP = 10;

const Con = styled(Flex)`
  flex: 1;
  height: 100%;
  min-width: 0;
  min-height: 0;
  background: var(--color-border-secondary);
`;

const ZoomToolbar = styled(Flex)`
  height: 48px;
  flex-shrink: 0;
  color: var(--color-text-secondary);
  .Icon {
    padding: 4px;
    border-radius: 4px;
  }
  .Icon[aria-disabled='false']:hover {
    color: var(--color-primary);
    background: var(--color-background-hover);
  }
  .Icon[aria-disabled='true'] {
    color: var(--color-text-disabled);
    cursor: not-allowed;
  }
  .zoomValue {
    min-width: 40px;
    text-align: center;
    font-size: 14px;
  }
`;

const ScrollArea = styled.div`
  flex: 1;
  min-height: 0;
  min-width: 0;
  padding: 32px;
  box-sizing: border-box;
  overflow: auto;
  display: flex;
`;

const Label = styled.div`
  flex-shrink: 0;
  margin: auto;
  box-shadow: var(--shadow-lg);
  border-radius: 12px;
  overflow: hidden;
  font-size: 0px;
  canvas {
    width: 100% !important;
    height: 100% !important;
  }
`;

const A4PreviewImage = styled.div`
  flex-shrink: 0;
  margin: auto;
  width: 300px;
  height: 420px;
  &.img1 {
    background-size: cover;
    background-image: url(${img1});
  }
  &.img2 {
    background-size: cover;
    background-image: url(${img2});
  }
  &.img3 {
    background-size: cover;
    background-image: url(${img3});
  }
  &.img4 {
    background-size: cover;
    background-image: url(${img4});
  }
  &.img5 {
    background-size: cover;
    background-image: url(${img5});
  }
`;

function A4Preview({ layout }) {
  return <A4PreviewImage className={`img${layout}`} />;
}

function getPreviewSize(width, height, zoom = 200) {
  if (!Number.isFinite(width) || !Number.isFinite(height)) return {};
  // 画布尺寸以 DPI_MM 像素/mm 生成，预览按 CSS 毫米和用户倍率等比例显示。
  return {
    width: `${(width / DPI_MM) * (zoom / 100)}mm`,
    height: `${(height / DPI_MM) * (zoom / 100)}mm`,
  };
}

export default function Preview(props) {
  const { config = {}, labelObject = {}, style = {}, zoom = 200, onZoomChange } = props;
  const { printType } = config;
  const { width, height } = labelObject.options || {};
  const isLabel = printType === PRINT_TYPE.QR || printType === PRINT_TYPE.BAR;
  const zoomOutDisabled = !onZoomChange || zoom <= MIN_PREVIEW_ZOOM;
  const zoomInDisabled = !onZoomChange || zoom >= MAX_PREVIEW_ZOOM;
  const con = useRef();
  useEffect(() => {
    const container = con.current;
    if (!container || !labelObject.canvas) return;
    container.replaceChildren(labelObject.canvas);
    labelObject.render();
    return () => container.replaceChildren();
  }, [config, labelObject]);
  const previewSize = getPreviewSize(width, height, zoom);
  return (
    <Con vertical style={style} role="region" aria-label={_l('打印预览')}>
      {isLabel && (
        <ZoomToolbar align="center" justify="center" gap={12} role="group" aria-label={_l('放大比例')}>
          <Icon
            icon="remove"
            className="Font20 pointer"
            aria-label={_l('缩小预览')}
            aria-disabled={zoomOutDisabled}
            onClick={
              zoomOutDisabled ? undefined : () => onZoomChange(Math.max(MIN_PREVIEW_ZOOM, zoom - PREVIEW_ZOOM_STEP))
            }
          />
          <span className="zoomValue" aria-live="polite">
            {zoom}%
          </span>
          <Icon
            icon="add"
            className="Font20 pointer"
            aria-label={_l('放大预览')}
            aria-disabled={zoomInDisabled}
            onClick={
              zoomInDisabled ? undefined : () => onZoomChange(Math.min(MAX_PREVIEW_ZOOM, zoom + PREVIEW_ZOOM_STEP))
            }
          />
        </ZoomToolbar>
      )}
      <ScrollArea>
        {isLabel && <Label style={previewSize} ref={con} role="img" aria-label={_l('标签预览')} />}
        {printType === PRINT_TYPE.A4 && <A4Preview layout={config.layout} />}
      </ScrollArea>
    </Con>
  );
}
