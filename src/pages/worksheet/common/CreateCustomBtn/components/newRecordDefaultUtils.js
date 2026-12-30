import _ from 'lodash';
import { formatControlsData } from 'src/utils/domain/control/normalization';
import { ALL_SYS } from 'src/utils/domain/control/widget';
import { DEF_R_TYPES, DEF_TYPES } from '../config';
import { sanitizeStaticDefsource } from './Inputs/staticValue';

export const getNewRecordDefaultValueControls = (controls = []) =>
  controls.filter(
    control =>
      !ALL_SYS.includes(control.controlId) &&
      DEF_TYPES.concat(DEF_R_TYPES).includes(control.type) &&
      !(control.type === 29 && _.get(control, 'advancedSetting.showtype') === '2'),
  );

export const formatNewRecordWriteControls = ({ writeControls = [], controls = [] }) =>
  writeControls
    .map(item => {
      const control = controls.find(({ controlId }) => controlId === item.controlId);
      if (!control) return undefined;

      const defsource = sanitizeStaticDefsource(item.defsource, control.type);
      return {
        ...item,
        defsource: _.get(
          formatControlsData([
            {
              ...control,
              advancedSetting: { defsource },
            },
          ])[0],
          'advancedSetting.defsource',
        ),
      };
    })
    .filter(Boolean);
