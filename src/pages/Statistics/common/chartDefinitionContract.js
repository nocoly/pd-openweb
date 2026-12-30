const chartDefinitionKeys = [
  'dataMode',
  'editor',
  'feature',
  'getName',
  'icon',
  'isAvailable',
  'load',
  'navigationVariants',
  'supportsOptionEmptyData',
  'type',
  'verifyLength',
];

const chartNavigationVariantKeys = ['getName', 'icon', 'showChartType'];
const chartEditorKeys = ['analysis', 'panels', 'showXAxis', 'valueAxisPanel'];

const getUnknownKeys = (value, allowedKeys) => Object.keys(value || {}).filter(key => !allowedKeys.includes(key));

const isNonEmptyString = value => typeof value === 'string' && Boolean(value.trim());

export const getChartDefinitionContractErrors = ({
  definitions,
  reportTypes,
  dataModes,
  analysisModes,
  editorPanelTypes,
  valueAxisPanelTypes,
  isDataModeSupported,
}) => {
  if (!Array.isArray(definitions)) {
    return ['chart definitions must be an array'];
  }

  const errors = [];
  const reportTypeValues = Object.values(reportTypes);
  const validDataModes = Object.values(dataModes);
  const validAnalysisModes = Object.values(analysisModes);
  const validEditorPanelTypes = Object.values(editorPanelTypes);
  const validValueAxisPanelTypes = Object.values(valueAxisPanelTypes);
  const definitionTypes = definitions.map(definition => definition?.type);

  reportTypeValues.forEach(reportType => {
    const count = definitionTypes.filter(type => type === reportType).length;

    if (count === 0) {
      errors.push(`report type ${reportType} is missing a chart definition`);
    } else if (count > 1) {
      errors.push(`report type ${reportType} has ${count} chart definitions`);
    }
  });

  definitions.forEach((definition, definitionIndex) => {
    const definitionPath = `definitions[${definitionIndex}]`;

    if (!definition || typeof definition !== 'object' || Array.isArray(definition)) {
      errors.push(`${definitionPath} must be an object`);
      return;
    }

    getUnknownKeys(definition, chartDefinitionKeys).forEach(key => {
      errors.push(`${definitionPath}.${key} is not a supported chart definition field`);
    });

    if (!reportTypeValues.includes(definition.type)) {
      errors.push(`${definitionPath}.type ${definition.type} is not declared in reportTypes`);
    }

    if (!isNonEmptyString(definition.icon)) {
      errors.push(`${definitionPath}.icon must be a non-empty string`);
    }

    if (typeof definition.getName !== 'function') {
      errors.push(`${definitionPath}.getName must be a function`);
    }

    if (typeof definition.load !== 'function') {
      errors.push(`${definitionPath}.load must be a function`);
    }

    if (!validDataModes.includes(definition.dataMode)) {
      errors.push(`${definitionPath}.dataMode ${definition.dataMode} is not declared in chartDataModes`);
    } else if (!isDataModeSupported(definition.dataMode)) {
      errors.push(`${definitionPath}.dataMode ${definition.dataMode} has no ChartHost adapter`);
    }

    ['supportsOptionEmptyData', 'verifyLength'].forEach(key => {
      if (definition[key] !== undefined && typeof definition[key] !== 'boolean') {
        errors.push(`${definitionPath}.${key} must be a boolean`);
      }
    });

    if (definition.isAvailable !== undefined && typeof definition.isAvailable !== 'function') {
      errors.push(`${definitionPath}.isAvailable must be a function`);
    }

    if (definition.navigationVariants !== undefined) {
      if (!Array.isArray(definition.navigationVariants) || !definition.navigationVariants.length) {
        errors.push(`${definitionPath}.navigationVariants must be a non-empty array`);
      } else {
        const showChartTypes = [];

        definition.navigationVariants.forEach((variant, variantIndex) => {
          const variantPath = `${definitionPath}.navigationVariants[${variantIndex}]`;

          if (!variant || typeof variant !== 'object' || Array.isArray(variant)) {
            errors.push(`${variantPath} must be an object`);
            return;
          }

          getUnknownKeys(variant, chartNavigationVariantKeys).forEach(key => {
            errors.push(`${variantPath}.${key} is not a supported navigation variant field`);
          });

          if (typeof variant.showChartType !== 'number') {
            errors.push(`${variantPath}.showChartType must be a number`);
          } else if (showChartTypes.includes(variant.showChartType)) {
            errors.push(`${variantPath}.showChartType ${variant.showChartType} is duplicated`);
          } else {
            showChartTypes.push(variant.showChartType);
          }

          if (variant.icon !== undefined && !isNonEmptyString(variant.icon)) {
            errors.push(`${variantPath}.icon must be a non-empty string`);
          }

          if (variant.getName !== undefined && typeof variant.getName !== 'function') {
            errors.push(`${variantPath}.getName must be a function`);
          }
        });
      }
    }

    if (definition.editor !== undefined) {
      const editorPath = `${definitionPath}.editor`;

      if (!definition.editor || typeof definition.editor !== 'object' || Array.isArray(definition.editor)) {
        errors.push(`${editorPath} must be an object`);
      } else {
        getUnknownKeys(definition.editor, chartEditorKeys).forEach(key => {
          errors.push(`${editorPath}.${key} is not a supported editor capability`);
        });

        if (definition.editor.analysis !== undefined && !validAnalysisModes.includes(definition.editor.analysis)) {
          errors.push(`${editorPath}.analysis ${definition.editor.analysis} is not supported`);
        }

        if (definition.editor.showXAxis !== undefined && typeof definition.editor.showXAxis !== 'boolean') {
          errors.push(`${editorPath}.showXAxis must be a boolean`);
        }

        if (
          definition.editor.valueAxisPanel !== undefined &&
          !validValueAxisPanelTypes.includes(definition.editor.valueAxisPanel)
        ) {
          errors.push(`${editorPath}.valueAxisPanel ${definition.editor.valueAxisPanel} is not supported`);
        }

        if (definition.editor.panels !== undefined) {
          if (!Array.isArray(definition.editor.panels)) {
            errors.push(`${editorPath}.panels must be an array`);
          } else {
            const panelTypes = new Set();

            definition.editor.panels.forEach((panelType, panelIndex) => {
              if (!validEditorPanelTypes.includes(panelType)) {
                errors.push(`${editorPath}.panels[${panelIndex}] ${panelType} is not supported`);
              } else if (panelTypes.has(panelType)) {
                errors.push(`${editorPath}.panels[${panelIndex}] ${panelType} is duplicated`);
              } else {
                panelTypes.add(panelType);
              }
            });
          }
        }
      }
    }
  });

  return errors;
};
