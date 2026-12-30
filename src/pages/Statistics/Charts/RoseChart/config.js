const finiteNumber = value => (typeof value === 'number' && Number.isFinite(value) ? value : null);

export const getRoseConfig = value => {
  const config = value && typeof value === 'object' ? value : {};
  const radius = Math.min(1, Math.max(0.1, finiteNumber(config.radius) ?? 0.9));
  const axisMin = finiteNumber(config.axisMin);
  const axisMax = finiteNumber(config.axisMax);

  return {
    radius,
    innerRadius: Math.min(
      Math.max(0, Math.round((radius - 0.01) * 100) / 100),
      Math.max(0, finiteNumber(config.innerRadius) ?? 0),
    ),
    axisLabelVisible: config.axisLabelVisible === true,
    axisGridVisible: config.axisGridVisible === true,
    axisTickCount: Math.min(10, Math.max(2, Math.round(finiteNumber(config.axisTickCount) ?? 5))),
    axisMin,
    axisMax: axisMax !== null && axisMax > (axisMin ?? 0) ? axisMax : null,
  };
};
