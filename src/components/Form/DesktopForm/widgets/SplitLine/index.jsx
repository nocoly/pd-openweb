import React from 'react';
import _ from 'lodash';
import SplitLineSection from 'src/pages/widgetConfig/widgetSetting/components/SplitLineConfig/SplitLineSection.jsx';
import { useSectionExpansion } from '../../components/SectionExpansion';

const SplitLine = props => {
  const { from, expandWidgetIds, setNavVisible, registerCell, worksheetId } = props;
  const expansion = useSectionExpansion(props.controlId);
  const sectionStyle = _.get(props, 'widgetStyle.sectionstyle') || '0';

  return (
    <SplitLineSection
      {...expansion}
      data={props}
      from={from}
      fromType="display"
      worksheetId={worksheetId}
      sectionstyle={sectionStyle}
      expandWidgetIds={expandWidgetIds}
      setNavVisible={setNavVisible}
      registerCell={registerCell}
    />
  );
};

export default SplitLine;
