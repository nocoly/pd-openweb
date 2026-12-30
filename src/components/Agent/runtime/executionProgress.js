// 只展示平台固定阶段；模型原文、工具载荷和任意服务端message不能成为进度文案。
const STAGES = new Set(['started', 'generating', 'reasoning', 'tool', 'tool_returned', 'finishing', 'stopping']);

export function isExecutionProgressStage(stage) {
  return typeof stage === 'string' && STAGES.has(stage);
}

export function getExecutionProgressText(stage) {
  switch (stage) {
    case 'started':
      return _l('开发执行器已启动');
    case 'generating':
      return _l('正在生成下一步内容');
    case 'reasoning':
      return _l('正在分析当前任务');
    case 'tool':
      return _l('正在执行开发工具');
    case 'tool_returned':
      return _l('工具调用已返回，正在处理后续步骤');
    case 'finishing':
      return _l('正在核验执行结果并收尾');
    case 'stopping':
      return _l('已达到执行预算，正在停止并核验状态');
    default:
      return '';
  }
}
