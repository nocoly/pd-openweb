import {
  BookOpen,
  Bot,
  ChartColumn,
  CircleHelp,
  FileSearch,
  Globe,
  LayoutDashboard,
  ListChecks,
  ListTree,
  MousePointerClick,
  Printer,
  Rows3,
  Shield,
  Sparkles,
  Table2,
  View,
  Workflow,
} from 'lucide-react';

export const revisionIcons = {
  thinking: Sparkles,
  ask_user: CircleHelp,
  fetch_info: FileSearch,
  load_skill: BookOpen,
  dispatch_task: ListChecks,
  worksheet: Table2,
  record: Rows3,
  view: View,
  custom_action: MousePointerClick,
  workflow: Workflow,
  role: Shield,
  custom_page: LayoutDashboard,
  chart: ChartColumn,
  chatbot: Bot,
  print_template: Printer,
  external_portal: Globe,
  app_nav: ListTree,
};

// 保留静态 _l 字面量用于语言提取，只在渲染时求值。
function actions() {
  return {
    thinking: _l('思考'),
    ask_user: _l('提问 · 已回答'),
    fetch_info: _l('获取应用信息'),
    load_skill: _l('加载应用搭建技能'),
    dispatch_task: _l('创建执行任务'),
    create_worksheet: _l('创建工作表'),
    update_worksheet: _l('更新工作表'),
    delete_worksheet: _l('删除工作表'),
    create_business_rule: _l('创建业务规则'),
    configure_business_rule: _l('配置业务规则'),
    update_business_rule: _l('更新业务规则'),
    delete_business_rule: _l('删除业务规则'),
    create_view: _l('创建视图'),
    update_view: _l('更新视图'),
    delete_view: _l('删除视图'),
    sort_views: _l('调整视图排序'),
    create_custom_action: _l('创建自定义动作'),
    update_custom_action: _l('更新自定义动作'),
    delete_custom_action: _l('删除自定义动作'),
    create_record: _l('添加记录'),
    update_record: _l('更新记录'),
    delete_record: _l('删除记录'),
    create_workflow: _l('创建工作流'),
    configure_workflow: _l('配置工作流节点'),
    update_workflow: _l('更新工作流'),
    publish_workflow: _l('发布工作流'),
    create_role: _l('创建角色'),
    update_role: _l('更新角色权限'),
    delete_role: _l('删除角色'),
    sort_roles: _l('调整角色排序'),
    create_custom_page: _l('创建自定义页面'),
    update_custom_page: _l('更新自定义页面'),
    delete_custom_page: _l('删除自定义页面'),
    create_chart: _l('创建统计图'),
    update_chart: _l('更新统计图'),
    delete_chart: _l('删除统计图'),
    sort_charts: _l('调整统计图排序'),
    create_chatbot: _l('创建对话机器人'),
    update_chatbot: _l('更新对话机器人'),
    delete_chatbot: _l('删除对话机器人'),
    create_print_template: _l('创建打印模板'),
    update_print_template: _l('更新打印模板'),
    open_portal: _l('开启外部用户门户'),
    close_portal: _l('关闭外部用户门户'),
    update_portal: _l('更新外部用户门户配置'),
    update_app: _l('更新应用配置'),
    create_section: _l('创建应用分组'),
    update_section: _l('更新应用分组'),
    delete_section: _l('删除应用分组'),
    sort_navigation: _l('调整应用导航排序'),
  };
}

export function revisionStepText(step) {
  const action = actions()[step.action] || _l('执行操作');
  return step.objectName ? `${action} · ${step.objectName}` : action;
}

export function revisionGroupTitle(steps) {
  const categories = {
    worksheet: _l('工作表'),
    record: _l('记录'),
    view: _l('视图'),
    custom_action: _l('自定义动作'),
    workflow: _l('工作流'),
    role: _l('角色'),
    custom_page: _l('自定义页面'),
    chart: _l('统计图'),
    chatbot: _l('对话机器人'),
    print_template: _l('打印模板'),
    external_portal: _l('外部用户门户'),
    app_nav: _l('应用导航'),
  };
  const business = [...new Set(steps.map(step => categories[step.category]).filter(Boolean))];

  if (business.length) return _l('配置%0', business.join('、'));
  const exploration = { ask_user: _l('向用户提问'), fetch_info: _l('获取信息'), load_skill: _l('加载技能') };
  const labels = [...new Set(steps.map(step => exploration[step.action]).filter(Boolean))];

  if (labels.length) return labels.join('，');
  return steps.some(step => step.action === 'dispatch_task') ? _l('创建执行任务') : _l('思考');
}
