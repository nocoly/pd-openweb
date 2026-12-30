export const ACTION_RESULT = {
  Failed: 0, // 失败，通常是指内部错误等
  Success: 1, // 成功
  ClientAlreadyAuthorized: 2, // 应用已授权，直接颁发 code 即可
  ClientNotExist: 3, // 应用不存在
  ClientClosed: 4, // 应用已关闭
  ClientRedirectUriError: 5, // redirect_uri 非法
  ClientIpBlocked: 6, // IP 不在白名单
  ClientScopeChanged: 7, // 应用 Scope 变更
  MemberScopeForbidden: 8, // 当前用户不在应用允许授权的人员范围内
  OrgAuthForbidden: 9, // 组织管理员不允许授权此应用
};

// 查询与提交使用相同的后端失败码；未知响应不推断具体失败原因。
export function getAuthorizationError(actionResult) {
  switch (actionResult) {
    case ACTION_RESULT.ClientNotExist:
    case ACTION_RESULT.ClientRedirectUriError:
      return 'invalid';
    case ACTION_RESULT.ClientClosed:
      return 'unavailable';
    case ACTION_RESULT.ClientIpBlocked:
      return 'ipBlocked';
    case ACTION_RESULT.MemberScopeForbidden:
      return 'memberScopeForbidden';
    case ACTION_RESULT.OrgAuthForbidden:
      return 'orgAuthForbidden';
    default:
      return 'failure';
  }
}

// 本地展示字典：每项依次为 code、明细文案、摘要对象、动作；顺序与设计稿一致。
const getScopeDefinitions = () => [
  {
    id: 'identity',
    name: _l('身份与组织'),
    items: [
      [200100, _l('获取用户所在组织列表'), 'userOrganizations', 'get'],
      [200200, _l('获取用户信息'), 'userInfo', 'get'],
      [50100, _l('查询组织部门'), 'departments', 'find'],
      [50400, _l('获取组织部门架构'), 'departmentTree', 'get'],
      [50200, _l('查询组织成员'), 'members', 'find'],
      [50300, _l('获取地区信息'), 'regions', 'get'],
      [50500, _l('获取部门成员列表'), 'departmentMembers', 'get'],
      [50600, _l('获取人员详细资料'), 'userDetails', 'get'],
    ],
  },
  {
    id: 'app',
    name: _l('应用管理'),
    items: [
      [10500, _l('获取应用列表'), 'app', 'get'],
      [10400, _l('获取应用信息'), 'app', 'get'],
      [10100, _l('创建应用'), 'app', 'create'],
      [10600, _l('创建应用项分组'), 'appSection', 'create'],
      [10700, _l('批量创建应用项'), 'appItem', 'create'],
      [10200, _l('编辑应用'), 'app', 'edit'],
      [10300, _l('删除应用'), 'app', 'delete'],
    ],
  },
  {
    id: 'worksheet',
    name: _l('工作表'),
    items: [
      [20500, _l('获取工作表列表'), 'worksheet', 'get'],
      [20400, _l('获取工作表详情'), 'worksheet', 'get'],
      [20100, _l('创建工作表'), 'worksheet', 'create'],
      [20200, _l('编辑工作表'), 'worksheet', 'edit'],
      [20300, _l('删除工作表'), 'worksheet', 'delete'],
      [30500, _l('获取行记录列表'), 'record', 'get'],
      [30100, _l('获取行记录详情'), 'record', 'get'],
      [30900, _l('获取行记录讨论'), 'recordDiscussion', 'get'],
      [31000, _l('获取行记录日志'), 'recordLog', 'get'],
      [31100, _l('获取透视表数据'), 'pivot', 'get'],
      [31200, _l('获取记录关联关系'), 'recordRelation', 'get'],
      [31300, _l('获取记录分享链接'), 'recordShareLink', 'get'],
      [30200, _l('创建行记录'), 'record', 'create'],
      [30600, _l('批量创建记录'), 'record', 'create'],
      [30300, _l('更新行记录'), 'record', 'edit'],
      [30700, _l('批量更新记录'), 'record', 'edit'],
      [30400, _l('删除行记录'), 'record', 'delete'],
      [30800, _l('批量删除记录'), 'record', 'delete'],
      [160100, _l('新建业务规则'), 'businessRule', 'create'],
      [160200, _l('获取业务规则列表'), 'businessRule', 'get'],
      [160300, _l('获取业务规则详情'), 'businessRule', 'get'],
      [160400, _l('更新业务规则'), 'businessRule', 'edit'],
      [160500, _l('删除业务规则'), 'businessRule', 'delete'],
      [40300, _l('获取选项列表'), 'option', 'get'],
      [40100, _l('创建选项'), 'option', 'create'],
      [40400, _l('更新选项'), 'option', 'edit'],
      [40200, _l('删除选项'), 'option', 'delete'],
    ],
  },
  {
    id: 'view',
    name: _l('视图'),
    items: [
      [140100, _l('创建视图'), 'view', 'create'],
      [140200, _l('获取视图列表'), 'view', 'get'],
      [140300, _l('获取视图详情'), 'view', 'get'],
      [140400, _l('更新视图'), 'view', 'edit'],
      [140500, _l('删除视图'), 'view', 'delete'],
      [140600, _l('视图排序'), 'view', 'sort'],
    ],
  },
  {
    id: 'chart',
    name: _l('统计'),
    items: [
      [130100, _l('新建统计图'), 'chart', 'create'],
      [130200, _l('获取工作表图表列表'), 'chart', 'get'],
      [130300, _l('获取单个图表详情'), 'chart', 'get'],
      [130400, _l('更新图表'), 'chart', 'edit'],
      [130500, _l('删除图表'), 'chart', 'delete'],
      [130600, _l('图表排序'), 'chart', 'sort'],
    ],
  },
  {
    id: 'custom_page',
    name: _l('自定义页面'),
    items: [
      [120100, _l('编辑自定义页面'), 'customPage', 'edit'],
      [120300, _l('更新自定义页面配置'), 'pageConfig', 'edit'],
      [120200, _l('获取自定义页面列表'), 'customPage', 'get'],
      [120400, _l('获取自定义页面组件详情'), 'pageComponent', 'get'],
      [120500, _l('删除自定义页面'), 'customPage', 'delete'],
    ],
  },
  {
    id: 'workflow',
    name: _l('工作流'),
    items: [
      [70200, _l('获取触发流程列表'), 'triggerProcess', 'get'],
      [70100, _l('获取触发流程详细'), 'triggerProcess', 'get'],
      [70300, _l('触发工作流'), 'workflow', 'trigger'],
      [71100, _l('获取工作流结构'), 'workflowStructure', 'get'],
      [70400, _l('获取审批流程执行列表'), 'approvalExecution', 'get'],
      [70500, _l('获取审批流程执行详情'), 'approvalExecution', 'get'],
      [70600, _l('创建工作流'), 'workflow', 'create'],
      [70700, _l('批量创建工作流节点'), 'workflowNode', 'create'],
      [70800, _l('校验工作流'), 'workflow', 'validate'],
      [71200, _l('发布工作流'), 'workflow', 'publish'],
      [70900, _l('删除工作流节点'), 'workflowNode', 'delete'],
      [71000, _l('删除工作流'), 'workflow', 'delete'],
      [71300, _l('更新流程配置'), 'workflowConfig', 'edit'],
      [71400, _l('放弃流程草稿'), 'workflowDraft', 'discard'],
      [71500, _l('关闭流程'), 'workflow', 'close'],
      [150100, _l('获取用户流程待办列表'), 'approval', 'get'],
      [150200, _l('获取审批待办详情'), 'approval', 'get'],
      [150300, _l('批量审批'), 'approval', 'approve'],
      [150400, _l('撤销'), 'approval', 'revoke'],
      [150500, _l('退回'), 'approval', 'return'],
      [150600, _l('中止'), 'approval', 'terminate'],
      [150700, _l('催办'), 'approval', 'urge'],
    ],
  },
  {
    id: 'role',
    name: _l('角色权限'),
    items: [
      [60400, _l('获取角色列表'), 'role', 'get'],
      [60200, _l('获取角色详情'), 'role', 'get'],
      [60700, _l('创建角色'), 'role', 'create'],
      [60600, _l('角色添加成员'), 'roleMember', 'add'],
      [60500, _l('角色移除成员'), 'roleMember', 'remove'],
      [60300, _l('成员退出所有角色'), 'allRoles', 'leave'],
      [60100, _l('删除角色'), 'role', 'delete'],
    ],
  },
  {
    id: 'custom_action',
    name: _l('自定义动作'),
    items: [
      [110300, _l('批量创建自定义动作'), 'customAction', 'create'],
      [110100, _l('获取自定义动作列表'), 'customAction', 'get'],
      [110400, _l('更新自定义动作'), 'customAction', 'edit'],
      [110500, _l('删除自定义动作'), 'customAction', 'delete'],
    ],
  },
  {
    id: 'ai',
    name: _l('AI 与知识库'),
    items: [
      [90100, _l('创建对话机器人'), 'chatbot', 'create'],
      [90200, _l('获取对话机器人列表'), 'chatbot', 'get'],
      [90300, _l('获取对话机器人详情'), 'chatbot', 'get'],
      [90400, _l('更新对话机器人'), 'chatbot', 'edit'],
      [90500, _l('删除对话机器人'), 'chatbot', 'delete'],
      [80100, _l('获取向量知识库列表'), 'knowledge', 'get'],
      [80200, _l('向量知识库检索'), 'knowledge', 'search'],
    ],
  },
];

const getSummaryLabels = () => ({
  objects: {
    userOrganizations: _l('用户所在组织'),
    userInfo: _l('用户信息'),
    departments: _l('组织部门'),
    departmentTree: _l('组织部门架构'),
    members: _l('组织成员'),
    regions: _l('地区信息'),
    departmentMembers: _l('部门成员'),
    userDetails: _l('人员详细资料'),
    app: _l('应用'),
    appItem: _l('应用项'),
    appSection: _l('应用项分组'),
    worksheet: _l('工作表'),
    record: _l('行记录'),
    recordDiscussion: _l('记录讨论'),
    recordLog: _l('记录日志'),
    pivot: _l('透视表数据'),
    recordRelation: _l('记录关联关系'),
    recordShareLink: _l('记录分享链接'),
    businessRule: _l('业务规则'),
    option: _l('选项'),
    view: _l('视图'),
    chart: _l('统计图'),
    customPage: _l('自定义页面'),
    pageConfig: _l('自定义页面配置'),
    pageComponent: _l('自定义页面组件详情'),
    triggerProcess: _l('可触发流程'),
    workflowStructure: _l('工作流结构'),
    approvalExecution: _l('审批执行记录'),
    workflow: _l('工作流'),
    workflowNode: _l('工作流节点'),
    workflowConfig: _l('工作流配置'),
    workflowDraft: _l('工作流草稿'),
    approval: _l('流程待办'),
    role: _l('角色'),
    roleMember: _l('角色成员'),
    allRoles: _l('全部角色'),
    customAction: _l('自定义动作'),
    chatbot: _l('对话机器人'),
    knowledge: _l('向量知识库'),
  },
  actions: {
    get: _l('获取'),
    find: _l('查询'),
    create: _l('创建'),
    edit: _l('编辑'),
    delete: _l('删除'),
    sort: _l('排序'),
    add: _l('添加'),
    remove: _l('移除'),
    leave: _l('退出'),
    publish: _l('发布'),
    trigger: _l('触发'),
    validate: _l('校验'),
    close: _l('关闭'),
    discard: _l('放弃'),
    approve: _l('审批'),
    revoke: _l('撤销'),
    return: _l('退回'),
    terminate: _l('中止'),
    urge: _l('催办'),
    search: _l('检索'),
  },
});

/** 按对象收集实际动作，只有完整动作集合相同时才合并对象。 */
function summarizeScopes(items, { objects, actions }, isChinese) {
  const buckets = new Map();
  Object.entries(objects).forEach(([object, name]) => {
    const selectedActions = Object.keys(actions).filter(action =>
      items.some(item => item[2] === object && item[3] === action),
    );
    if (!selectedActions.length) return;
    const key = selectedActions.join('|');
    if (!buckets.has(key)) buckets.set(key, { actions: selectedActions, objects: [] });
    buckets.get(key).objects.push(name);
  });

  return Array.from(buckets.values())
    .map(bucket => {
      const names = bucket.objects;

      // 非中文使用可翻译的“对象：动作”模板，避免套用中文语序和连接词。
      if (!isChinese) {
        return _l('%0: %1', names.join(', '), bucket.actions.map(action => actions[action].trim()).join(', '));
      }

      const object =
        names.length === 1 ? names[0] : `${names.slice(0, -1).join(_l('、'))}${_l('和')}${names[names.length - 1]}`;
      return `${bucket.actions.map(action => actions[action]).join(_l('、'))}${object}`;
    })
    .join(isChinese ? _l('，') : '; ');
}

/** 只归组服务端实际勾选的权限；分类本身不计数，未知 code 保留到其他权限。 */
export function getScopeGroups(scopes) {
  const selected = new Map();

  if (Array.isArray(scopes)) {
    scopes.forEach(scope => {
      if (!scope || !Array.isArray(scope.children)) return;
      scope.children.forEach(child => {
        if (child && child.checked && child.code != null && !selected.has(child.code)) {
          selected.set(child.code, child);
        }
      });
    });
  }

  const lang = getCurrentLang();
  const isChinese = !lang || lang.startsWith('zh');
  const labels = getSummaryLabels();
  const groups = [];
  getScopeDefinitions().forEach(group => {
    const items = group.items.filter(([code]) => selected.has(code));
    if (!items.length) return;
    groups.push({
      id: group.id,
      name: group.name,
      summary: summarizeScopes(items, labels, isChinese),
      items: items.map(([code, label]) => {
        const { key } = selected.get(code);
        selected.delete(code);
        return { code, key, label };
      }),
    });
  });

  if (selected.size) {
    const items = Array.from(selected.values()).map(item => ({
      code: item.code,
      key: item.key,
      label: item.displayName || item.key || String(item.code),
    }));
    groups.push({
      id: 'other',
      name: _l('其他权限'),
      summary: items.map(item => item.label).join(isChinese ? _l('，') : '; '),
      items,
    });
  }

  return { groups, total: groups.reduce((count, group) => count + group.items.length, 0) };
}
