// 12.5 主题协调色：每组按配置顺序供统计图使用。
const themeCoordinatedColors = [
  {
    themeColors: ['#A00416', '#D81029', '#F21B65'],
    colors: ['#D81029', '#C52965', '#E85D3F', '#9E2A50', '#F08A3C', '#B43B8F', '#C7462E', '#E04F78'],
  },
  {
    themeColors: ['#FC532E', '#D98936', '#FD982E'],
    colors: ['#FD982E', '#D95B32', '#E6B72E', '#B86A21', '#F2B94B', '#C94836', '#A88F25', '#E8803A'],
  },
  {
    themeColors: ['#8E481B'],
    colors: ['#8E481B', '#A65A3A', '#9A7426', '#6F4F2E', '#C17845', '#7A6A2D', '#A44332', '#B58A4C'],
  },
  {
    themeColors: ['#3A16AF', '#9D26B0', '#732ED1'],
    colors: ['#732ED1', '#3F58C7', '#A633B5', '#5B2A9D', '#C04A91', '#426BC2', '#8C55D6', '#9D2F70'],
  },
  {
    themeColors: ['#4051B6', '#3054EB', '#2296F3', '#1FBCD5'],
    colors: ['#3054EB', '#1C9AB7', '#5942C7', '#2676C5', '#168E83', '#3B69A8', '#4878DB', '#6A46B8'],
  },
  {
    themeColors: ['#21710F', '#4CAF50', '#7DB421'],
    colors: ['#4CAF50', '#178E72', '#8AAE2E', '#2F7D45', '#16A3A0', '#6F8F2A', '#24A85D', '#A6B83B'],
  },
  {
    themeColors: ['#455A65'],
    colors: ['#455A65', '#2F7180', '#596A8C', '#3E8090', '#675D8C', '#4C6F72', '#3E5F8A', '#6B7F86'],
  },
];

export const getThemeCoordinatedColors = themeColor => {
  if (typeof themeColor !== 'string') return undefined;

  return themeCoordinatedColors.find(item => item.themeColors.includes(themeColor.toUpperCase()))?.colors.slice();
};
