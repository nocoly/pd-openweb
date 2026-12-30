import _ from 'lodash';
import { getWorldMapOptions } from './options';

export const loadWorldMap = () => Promise.all([import('@antv/l7'), import('@antv/l7-maps')]);
const inputKeys = ['reportData', 'themeColor', 'projectId', 'customPageConfig', 'isThumbnail'];

export function createWorldMap(element, initialProps, [l7, maps], emit) {
  const { Scene, PointLayer, LayerPopup } = l7;
  const { GaodeMap } = maps;
  let props = initialProps;
  let scene;
  let disposeScene = _.noop;
  let destroyed = false;

  const render = () => {
    disposeScene();
    const options = getWorldMapOptions(props);
    const current = new Scene({ id: element, map: new GaodeMap(options.map), logoVisible: false });
    scene = current;
    let pointLayer;

    const handleClick = event => {
      if (!destroyed && scene === current) emit({ type: 'select', event });
    };

    const handleLoaded = () => {
      if (destroyed || scene !== current) return;
      pointLayer = new PointLayer({})
        .source(options.data)
        .shape('circle')
        .size('mag', mag => mag)
        .color('colorIndex', index => options.colors[index % options.colors.length] || options.colors[0])
        .active({ color: options.activeColor, mix: 0.6 })
        .style({ opacity: 0.3, strokeWidth: 1 });
      pointLayer.on('click', handleClick);
      current.addLayer(pointLayer);
      current.addPopup(new LayerPopup({ items: [{ layer: pointLayer, fields: options.fields }], trigger: 'hover' }));
    };

    current.on('loaded', handleLoaded);
    const observer = new ResizeObserver(() => {
      if (current.loaded && scene === current) current.map.resize?.();
    });
    observer.observe(element);
    disposeScene = () => {
      observer.disconnect();
      current.off('loaded', handleLoaded);
      pointLayer?.off('click', handleClick);
      if (scene === current) scene = null;
      current.destroy();
    };

    emit({ type: 'reset' });
  };

  render();

  return {
    update(nextProps) {
      const changed = !_.isEqual(_.pick(props, inputKeys), _.pick(nextProps, inputKeys));
      props = nextProps;
      if (!destroyed && changed) render();
    },
    zoomIn: () => scene?.loaded && scene.zoomIn(),
    zoomOut: () => scene?.loaded && scene.zoomOut(),
    reset: () => scene?.loaded && scene.setZoom(1),
    destroy() {
      destroyed = true;
      disposeScene();
    },
  };
}
