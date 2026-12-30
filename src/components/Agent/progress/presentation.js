import {
  BookOpen,
  CircleHelp,
  CloudUpload,
  Database,
  FileSearch,
  FileText,
  Globe,
  Library,
  ListChecks,
  Monitor,
  Sparkles,
  Users,
} from 'lucide-react';
import { revisionIcons, revisionStepText } from './adapters/appRevision';

export const stepIcons = {
  ...revisionIcons,
  app_backup: CloudUpload,
  thinking: Sparkles,
  ask_user: CircleHelp,
  fetch_info: FileSearch,
  fetch_org_info: Users,
  web_search: Globe,
  load_skill: BookOpen,
  query_data: Database,
  knowledge: Library,
  attachment: FileText,
  website_req: Monitor,
  operation: ListChecks,
};

// 翻译在展示时求值；文案、折叠标题词互相独立，工具名称不直接展示给用户。
function actionText() {
  return {
    thinking: _l('思考'),
    create_app_backup: _l('备份应用结构'),
    ask_user: _l('向用户提问 · 已回答'),
    fetch_info: _l('获取应用信息'),
    fetch_org_info: _l('获取组织信息'),
    web_search: _l('联网搜索'),
    load_skill: _l('加载技能'),
    load_app_skill: _l('加载应用搭建技能'),
    load_file_skill: _l('加载文件制作技能'),
    read_records: _l('查询记录数据'),
    aggregate_records: _l('统计汇总数据'),
    read_record_activity: _l('查询记录日志与讨论'),
    read_approvals: _l('查询审批信息'),
    search_knowledge: _l('检索应用知识库'),
    read_attachment: _l('解析附件内容'),
    export_file: _l('生成导出文件'),
    save_requirements: _l('保存网站需求方案'),
    configure_portal: _l('配置外部用户门户'),
    configure_navigation: _l('配置应用导航'),
    delete_workflow: _l('删除工作流'),
    configure_public_form: _l('配置公开表单'),
    configure_share_card: _l('配置分享卡片'),
    close_workflow: _l('关闭工作流'),
    delete_print_template: _l('删除打印模板'),
    generate_print_template_file: _l('生成打印模板文件'),
    preview_print_template: _l('预览校验模板版式'),
    load_development_skill: _l('加载开发技能'),
    load_design_skill: _l('加载前端设计技能'),
    load_template_skill: _l('加载场景模板技能'),
    read_project_code: _l('读取项目代码'),
    prepare_environment: _l('准备运行环境'),
    connect_app_data: _l('配置应用数据连接'),
    write_backend: _l('编写后端接口'),
    write_frontend: _l('编写前端页面'),
    write_tests: _l('编写测试与配置'),
    test_project: _l('执行本地测试与检查'),
    register_build: _l('打包构建版本'),
    check_runtime: _l('检查与恢复运行状态'),
    publish_service: _l('正式发布服务'),
    deploy_preview: _l('部署并生成预览'),
    execute_tool: _l('执行操作'),
  };
}

export function standardStepText(step) {
  const labels = actionText();
  if (!Object.hasOwn(labels, step.action)) return revisionStepText(step);
  return step.objectName ? `${labels[step.action]} · ${step.objectName}` : labels[step.action];
}

export function standardGroupTitle(steps) {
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
  const business = [
    ...new Set(
      steps
        .map(step =>
          Object.hasOwn(categories, step.category) && !['deploy_preview', 'publish_service'].includes(step.action)
            ? categories[step.category]
            : '',
        )
        .filter(Boolean),
    ),
  ];
  if (business.length) return _l('配置%0', business.join('、'));
  const titles = {
    create_app_backup: _l('备份应用结构'),
    ask_user: _l('向用户提问'),
    fetch_info: _l('获取应用信息'),
    fetch_org_info: _l('获取组织信息'),
    web_search: _l('联网搜索'),
    load_skill: _l('加载技能'),
    load_app_skill: _l('加载技能'),
    load_file_skill: _l('加载技能'),
    read_records: _l('查询数据'),
    aggregate_records: _l('查询数据'),
    read_record_activity: _l('查询数据'),
    read_approvals: _l('查询审批'),
    search_knowledge: _l('检索知识库'),
    read_attachment: _l('读取附件'),
    export_file: _l('生成文件'),
    save_requirements: _l('保存需求'),
    load_development_skill: _l('加载技能'),
    load_design_skill: _l('加载技能'),
    load_template_skill: _l('加载技能'),
    read_project_code: _l('读取代码'),
    prepare_environment: _l('准备环境'),
    connect_app_data: _l('配置数据连接'),
    write_backend: _l('编写后端'),
    write_frontend: _l('编写前端'),
    write_tests: _l('编写测试'),
    test_project: _l('本地测试'),
    register_build: _l('打包版本'),
    check_runtime: _l('检查状态'),
    publish_service: _l('正式发布'),
    deploy_preview: _l('部署预览'),
  };
  const words = [
    ...new Set(
      steps
        .filter(step => step.action !== 'thinking')
        .map(step => (Object.hasOwn(titles, step.action) ? titles[step.action] : _l('执行操作'))),
    ),
  ];
  return words.length ? words.join('，') : _l('思考');
}
