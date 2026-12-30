// 展示目录仅在前端维护。后端记录原始工具事实，新增 Agent 可直接复用这些映射。
const writeTools = {
  create_worksheet: ['create_worksheet', 'worksheet'],
  update_worksheet: ['update_worksheet', 'worksheet'],
  update_worksheet_settings: ['update_worksheet', 'worksheet'],
  delete_worksheet: ['delete_worksheet', 'worksheet'],
  create_worksheet_index: ['update_worksheet', 'worksheet'],
  update_worksheet_index: ['update_worksheet', 'worksheet'],
  delete_worksheet_index: ['update_worksheet', 'worksheet'],
  create_business_rule: ['create_business_rule', 'worksheet'],
  update_business_rule: ['update_business_rule', 'worksheet'],
  delete_business_rule: ['delete_business_rule', 'worksheet'],
  switch_public_form: ['configure_public_form', 'worksheet'],
  update_public_form: ['configure_public_form', 'worksheet'],
  update_public_form_settings: ['configure_public_form', 'worksheet'],
  reset_public_form_fields: ['configure_public_form', 'worksheet'],
  refresh_public_form_url: ['configure_public_form', 'worksheet'],
  update_share_card_setting: ['configure_share_card', 'worksheet'],
  save_worksheet_filter: ['update_worksheet', 'worksheet'],
  delete_worksheet_filter: ['update_worksheet', 'worksheet'],
  create_view: ['create_view', 'view'],
  update_view: ['update_view', 'view'],
  delete_view: ['delete_view', 'view'],
  sort_views: ['sort_views', 'view'],
  create_custom_actions: ['create_custom_action', 'custom_action'],
  update_custom_action: ['update_custom_action', 'custom_action'],
  delete_custom_action: ['delete_custom_action', 'custom_action'],
  create_record: ['create_record', 'record'],
  batch_create_records: ['create_record', 'record'],
  update_record: ['update_record', 'record'],
  batch_update_records: ['update_record', 'record'],
  delete_record: ['delete_record', 'record'],
  batch_delete_records: ['delete_record', 'record'],
  create_process: ['create_workflow', 'workflow'],
  batch_create_process_nodes: ['update_workflow', 'workflow'],
  batch_delete_process_nodes: ['update_workflow', 'workflow'],
  update_workflow_node: ['update_workflow', 'workflow'],
  update_workflow_info: ['update_workflow', 'workflow'],
  update_workflow_variables: ['update_workflow', 'workflow'],
  close_workflow: ['close_workflow', 'workflow'],
  delete_process: ['delete_workflow', 'workflow'],
  publish_process: ['publish_workflow', 'workflow'],
  create_role: ['create_role', 'role'],
  update_role: ['update_role', 'role'],
  add_member_to_role: ['update_role', 'role'],
  remove_member_from_role: ['update_role', 'role'],
  delete_role: ['delete_role', 'role'],
  sort_roles: ['sort_roles', 'role'],
  update_custom_page: ['update_custom_page', 'custom_page'],
  patch_custom_page_components: ['update_custom_page', 'custom_page'],
  update_custom_page_settings: ['update_custom_page', 'custom_page'],
  delete_custom_page: ['delete_custom_page', 'custom_page'],
  create_chart: ['create_chart', 'chart'],
  update_chart: ['update_chart', 'chart'],
  delete_chart: ['delete_chart', 'chart'],
  sort_charts: ['sort_charts', 'chart'],
  move_chart: ['create_chart', 'chart'],
  create_chatbot: ['create_chatbot', 'chatbot'],
  update_chatbot: ['update_chatbot', 'chatbot'],
  delete_chatbot: ['delete_chatbot', 'chatbot'],
  create_system_print_template: ['create_print_template', 'print_template'],
  create_file_print_template: ['create_print_template', 'print_template'],
  create_qr_code_print_template: ['create_print_template', 'print_template'],
  create_barcode_print_template: ['create_print_template', 'print_template'],
  update_system_print_template: ['update_print_template', 'print_template'],
  update_file_print_template: ['update_print_template', 'print_template'],
  replace_print_template_file: ['update_print_template', 'print_template'],
  update_qr_code_print_template: ['update_print_template', 'print_template'],
  update_barcode_print_template: ['update_print_template', 'print_template'],
  delete_print_template: ['delete_print_template', 'print_template'],
  patch_portal_config: ['configure_portal', 'external_portal'],
  update_portal_config: ['configure_portal', 'external_portal'],
  update_app: ['update_app', 'app_nav'],
  create_app_sections: ['configure_navigation', 'app_nav'],
  update_app_section: ['configure_navigation', 'app_nav'],
  delete_app_section: ['configure_navigation', 'app_nav'],
  sort_app_sections: ['configure_navigation', 'app_nav'],
  sort_app_items: ['configure_navigation', 'app_nav'],
  move_app_items: ['configure_navigation', 'app_nav'],
};

export function isAppWriteTool(tool) {
  return tool === 'create_custom_page' || Object.hasOwn(writeTools, tool);
}

// 目录只描述工具语义；场景过滤单独处理，不按主/子调用改变同一工具的展示。
const readTools = Object.fromEntries([
  ...[
    'get_app_list',
    'get_app_info',
    'get_portal_status',
    'get_app_worksheets_list',
    'get_worksheet_structure',
    'get_worksheet_settings',
    'get_worksheet_field',
    'get_view_structure',
    'get_business_rule_list',
    'get_business_rule_detail',
    'get_custom_action_list',
    'get_worksheet_index_list',
    'get_role_list',
    'get_role_details',
    'get_role_summary',
    'get_custom_page_structure',
    'get_chart_list',
    'get_chart_details',
    'get_workflow_list',
    'get_workflow_structure',
    'get_chatbot_details',
    'get_public_form_config',
    'get_share_card_setting',
    'get_workflow_variables',
    'get_workflow_node',
    'get_workflow_sms_templates',
    'get_worksheet_filter_list',
    'get_worksheet_filter',
    'get_custom_page_component',
    'get_custom_page_settings',
    'get_print_template_list',
    'get_print_template_details',
    'get_role_worksheet_permission',
    'get_portal_config_sections',
    'get_app_ai_models',
    'website_inspect_hap_relationship',
  ].map(name => [name, ['fetch_info', 'fetch_info']]),
  ...[
    'get_current_user',
    'find_member',
    'find_department',
    'get_sms_signatures',
    'get_departments',
    'get_department_users',
    'get_user_details',
    'get_org_detail',
  ].map(name => [name, ['fetch_org_info', 'fetch_org_info']]),
  ...['get_record_list', 'get_record_details', 'get_record_relations'].map(name => [
    name,
    ['read_records', 'query_data'],
  ]),
  ['get_record_pivot_data', ['aggregate_records', 'query_data']],
  ...['get_record_logs', 'get_record_discussions'].map(name => [name, ['read_record_activity', 'query_data']]),
  ...['get_approve_list', 'get_approve_details', 'get_approval_list_by_row', 'get_approval_detail'].map(name => [
    name,
    ['read_approvals', 'query_data'],
  ]),
  ...['get_app_knowledge_list', 'knowledge_search'].map(name => [name, ['search_knowledge', 'knowledge']]),
  ['read_attachment', ['read_attachment', 'attachment']],
  ['execute_file_task', ['export_file', 'attachment']],
  ['web_search', ['web_search', 'web_search']],
  ['BochaWebSearch', ['web_search', 'web_search']],
  ['website_save_requirements', ['save_requirements', 'website_req']],
]);
const revisionInternal = new Set([
  'choose_revision_backup',
  'get_app_backup_list',
  'delete_app_backup',
  'close_revision_context',
  'validate_revision_plan',
  'get_mcp_tool_schema',
  'validate_process',
  'resolve_portal_assets',
]);
const planAgents = new Set(['app-plan-builder', 'app-plan-builder-public']);
const referenceForCategory = {
  worksheet: 'worksheet',
  record: 'worksheet',
  view: 'view',
  custom_action: 'action',
  workflow: 'workflow',
  role: 'role',
  custom_page: 'page',
  chart: 'chart',
  chatbot: 'chatbot',
  print_template: 'template',
  app_nav: 'app',
};

// V1 历史仍使用旧 profile；V2 的展示目录不以 profile 分叉。
export function profileForAgent(agentName) {
  if (agentName === 'app-revision-agent') return 'app-revision';
  if (agentName === 'app-query-agent') return 'query';
  return 'default';
}

function hidden(record, rootAgent) {
  const tool = record.toolName;
  if (tool.startsWith('revise_')) return true;
  if (planAgents.has(rootAgent)) return true;
  if (rootAgent === 'app-revision-agent') {
    if (revisionInternal.has(tool)) return true;
    if (record.agentName && record.agentName !== rootAgent && /^(get_|find_|load_skill$)/.test(tool)) return true;
  }

  if (rootAgent === 'app-query-agent' && tool === 'list_session_files') return true;
  return rootAgent === 'website-requirements-agent' && tool === 'website_read_requirements';
}

function normalizeType(type) {
  const aliases = { 0: 'worksheet', 1: 'custom_page', customPage: 'custom_page', page: 'custom_page' };
  return Object.hasOwn(aliases, type) ? aliases[type] : type;
}

const websiteActions = {
  Glob: 'read_project_code',
  Grep: 'read_project_code',
  LS: 'read_project_code',
  Bash: 'test_project',
  website_prepare_environment: 'prepare_environment',
  website_prepare_hap_connection: 'connect_app_data',
  website_register_build: 'register_build',
  website_get_runtime_diagnostics: 'check_runtime',
  website_recover_deployment: 'check_runtime',
};

export function describeWebsiteTool(toolName, { fileKind, stage } = {}) {
  const tool = toolName.replace(/^mcp__[^_]+(?:_[^_]+)*__/, '');
  let action = Object.hasOwn(websiteActions, tool) ? websiteActions[tool] : '';

  if (tool === 'Read') {
    action =
      {
        development: 'load_development_skill',
        design: 'load_design_skill',
        template: 'load_template_skill',
        office: 'load_file_skill',
      }[fileKind] || 'read_project_code';
  }

  if (['Write', 'Edit', 'MultiEdit'].includes(tool)) {
    if (!fileKind) return [];
    action = fileKind === 'backend' ? 'write_backend' : fileKind === 'frontend' ? 'write_frontend' : 'write_tests';
  }

  if (
    [
      'website_prepare_deployment',
      'website_verify_deployment_resources',
      'website_activate_deployment',
      'website_report_deployment',
    ].includes(tool)
  ) {
    action = stage === 'production' ? 'publish_service' : stage === 'preview' ? 'deploy_preview' : '';
  }

  if (!action) return [];
  const category = action.startsWith('load_')
    ? 'load_skill'
    : ['read_project_code', 'connect_app_data'].includes(action)
      ? 'fetch_info'
      : ['deploy_preview', 'publish_service'].includes(action)
        ? 'external_portal'
        : 'website_req';
  return [{ action, category }];
}

function describeTool(record, rootAgent) {
  const tool = record.toolName;
  const { name, references: refs, items, skillName } = record.metadata;
  if (hidden(record, rootAgent)) return [];
  if (rootAgent === 'website-development-agent') return describeWebsiteTool(tool, record.metadata);
  if (rootAgent === 'app-revision-agent' || record.agentName === 'print-template-revision-sub-agent') {
    if (tool === 'execute_file_task') return [{ action: 'generate_print_template_file', category: 'print_template' }];
    if (tool === 'preview_print_template') return [{ action: 'preview_print_template', category: 'print_template' }];
  }

  if (tool === 'create_app_backup') return [{ action: 'create_app_backup', category: 'app_backup' }];
  if (tool === 'load_skill') {
    const fileSkill = skillName?.startsWith('query-office-files');
    return [
      {
        action: fileSkill ? 'load_file_skill' : skillName?.startsWith('hap-') ? 'load_app_skill' : 'load_skill',
        category: 'load_skill',
      },
    ];
  }

  if (tool === 'create_app_items' || tool === 'update_app_items') {
    const result = items.flatMap(item => {
      const type = normalizeType(item.type);
      return ['worksheet', 'custom_page', 'chatbot'].includes(type)
        ? [
            {
              action: `${tool === 'create_app_items' ? 'create' : 'update'}_${type}`,
              category: type,
              objectName: item.name,
            },
          ]
        : [];
    });
    return result.length ? result : [{ action: 'execute_tool', category: 'operation' }];
  }

  if (tool === 'switch_portal') return [{ action: 'configure_portal', category: 'external_portal' }];
  if (Object.hasOwn(readTools, tool)) {
    let [action, category] = readTools[tool];
    // 文档明确区分样本/结构探查和实际数据查询；未知 Agent 默认保留工具本身语义。
    if (
      ['app-revision-agent', 'website-requirements-agent'].includes(rootAgent) &&
      ['read_records', 'aggregate_records'].includes(action)
    )
      [action, category] = ['fetch_info', 'fetch_info'];
    const objectName = ['read_records', 'aggregate_records', 'read_record_activity'].includes(action)
      ? refs.worksheet?.name
      : action === 'read_attachment'
        ? record.metadata.fileName
        : '';
    return [{ action, category, objectName }];
  }

  if (!Object.hasOwn(writeTools, tool)) return [{ action: 'execute_tool', category: 'operation' }];
  let [action, category] = writeTools[tool];
  // 以对象元信息判断上下文，同一工具由主 Agent 直接调用也得到一致结果。
  if (['update_chart', 'create_chart', 'move_chart'].includes(tool) && (refs.targetPage || refs.page))
    return [{ action: 'update_custom_page', category: 'custom_page', objectName: (refs.targetPage || refs.page).name }];
  const chatbot = refs.chatbot || (refs.workflow?.type === 'chatbot' ? refs.workflow : null);
  if (chatbot && ['update_workflow_node', 'publish_process'].includes(tool))
    return [{ action: 'update_chatbot', category: 'chatbot', objectName: chatbot.name }];
  if (['create_view', 'create_custom_actions'].includes(tool) && items.length)
    return items.map(item => ({ action, category, objectName: item.name }));
  const parentName = refs.worksheet?.name;
  const reference = tool.includes('business_rule') ? refs.rule : refs[referenceForCategory[category]];
  let objectName =
    category === 'record' || ['sort_views', 'sort_charts'].includes(tool) ? parentName : name || reference?.name;

  if (tool.includes('business_rule') && !objectName) {
    objectName = parentName;
    if (tool === 'create_business_rule') action = 'configure_business_rule';
  }

  if (['sort_roles', 'configure_navigation', 'configure_portal'].includes(action)) objectName = '';
  return [{ action, category, objectName }];
}

export function describeRecord(record, rootAgent) {
  if (record.kind === 'reasoning') return [{ action: 'thinking', category: 'thinking' }];
  if (record.kind === 'user-answer') return [{ action: 'ask_user', category: 'ask_user' }];
  return record.kind === 'tool' ? describeTool(record, rootAgent) : [];
}
