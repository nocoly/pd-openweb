import { NODE_TYPE } from '../../WorkflowSettings/enum';

export const END_ID = '99';
export const GOTO_LINE_GAP = 80;
const UNVISITED = 0;
const PREDICTED = 1;
const EXECUTED = 2;
const CURRENT = 3;
const LINE_STATES = ['unvisited', 'predicted', 'executed'];

export function normalizeFlowExecution({ execIds, execPendingIds, flowNodeMap }) {
  const executed = new Set(execIds);
  const pending = new Set(execPendingIds);
  const predictedGotoIds = new Set();

  executed.forEach(id => {
    // 节点状态以已执行为准，重复预判的跳转仍可用于判断下一轮出口。
    if (pending.delete(id) && flowNodeMap[id]?.typeId === NODE_TYPE.GOTO) predictedGotoIds.add(id);
  });
  return { execIds: [...executed], execPendingIds: [...pending], predictedGotoIds };
}

export function getExecutionStatus(execIds, execPendingIds, currentNodeIds = []) {
  const status = new Map(execPendingIds.map(id => [id, PREDICTED]));
  execIds.forEach(id => status.set(id, EXECUTED));
  currentNodeIds.forEach(id => status.set(id, CURRENT));
  return status;
}

export function getCardState(status, id, currentId) {
  if (status.get(id) === EXECUTED) return 'executed';
  return status.get(id) === CURRENT || (id === currentId && status.get(id) === PREDICTED) ? 'current' : 'inactive';
}

export function getReturnRoutes(nodes, status, cards) {
  const targets = new Map();
  Object.values(nodes).forEach(node => {
    if (node.typeId !== NODE_TYPE.GOTO || !node.selectNodeId || !(node.execCount > 0)) return;
    if (status.get(node.id) !== EXECUTED) return;
    if (cards && (!cards.has(node.id) || !cards.has(node.selectNodeId))) return;

    const sources = targets.get(node.selectNodeId) || [];
    sources.push(node);
    targets.set(node.selectNodeId, sources);
  });

  let leftLane = 0;
  let rightLane = 0;
  return Array.from(targets.values()).flatMap(sources => {
    if (cards) {
      sources.sort((a, b) => {
        const from = cards.get(a.id);
        const to = cards.get(b.id);
        return from.x - to.x || from.top - to.top;
      });
    }

    const leftCount = Math.ceil(sources.length / 2);
    return sources.map((node, index) => {
      const left = index < leftCount;
      const sideIndex = left ? index : index - leftCount;
      const sideCount = left ? leftCount : sources.length - leftCount;
      return { node, left, lane: left ? leftLane++ : rightLane++, sideIndex, sideCount };
    });
  });
}

export function getFlowLines({ nodes, startId, status, predictedGotoIds, cards, branches, workNodeIds = [] }) {
  const lines = [];
  const workSuccessors = new Map();
  workNodeIds.forEach((id, index) => {
    const nextWorkId = workNodeIds[index + 1];
    if (!id || !nextWorkId) return;
    const successors = workSuccessors.get(id) || [];
    successors.push(nextWorkId);
    workSuccessors.set(id, successors);
  });

  const nodeStatus = id => (status.get(id) === CURRENT ? PREDICTED : status.get(id) || UNVISITED);
  const rowStatus = id =>
    branches.has(id) ? Math.max(nodeStatus(id), ...nodes[id].flowIds.map(nodeStatus)) : nodeStatus(id);
  const arrivalStatus = id => (status.get(id) === CURRENT ? EXECUTED : rowStatus(id));
  const activeBranches = new Set();
  const hasPrediction = Array.from(status.values()).some(value => value === PREDICTED || value === CURRENT);

  const edge = (from, to, turnY) => {
    if (!from || !to) return UNVISITED;
    const color = Math.min(from.status, to.status);
    const bend = turnY ?? (from.y + to.y) / 2;

    lines.push({
      status: color,
      path: `M ${from.x} ${from.y} V ${bend} H ${to.x} V ${to.y}`,
      length: Math.abs(bend - from.y) + Math.abs(to.x - from.x) + Math.abs(to.y - bend),
    });
    return color;
  };

  const sequence = (id, stopId) => {
    const ids = [];
    const visited = new Set();

    while (id && id !== END_ID && id !== stopId && nodes[id] && !visited.has(id)) {
      visited.add(id);
      if (cards.has(id) || branches.has(id)) ids.push(id);
      id = nodes[id].nextId;
    }

    return ids;
  };

  const drawSequence = (ids, entrance, exit, isBranch = false) => {
    let previous = entrance;

    ids.forEach((id, index) => {
      const node = nodes[id];
      const nextId = ids[index + 1];
      const nextStatus = nextId ? arrivalStatus(nextId) : (exit?.status ?? UNVISITED);
      const turnY = isBranch && index === 0 ? entrance.y : undefined;

      if (branches.has(id) && !activeBranches.has(id)) {
        const { x, top, bottom } = branches.get(id);
        const entryStatus = rowStatus(id);
        const start = { x, y: top, status: entryStatus };
        edge(previous, start, turnY);
        activeBranches.add(id);
        const merge = { x, y: bottom, status: nextStatus, nextId: nextId || exit?.nextId };
        const exitStates = node.flowIds.map(branchId =>
          drawSequence(sequence(branchId, node.nextId), start, merge, true),
        );
        activeBranches.delete(id);
        // 只知道汇合后的节点会到达时，标记公共出线，保留各分支出口的实际状态。
        const predictedExit = entryStatus && nextStatus === PREDICTED ? PREDICTED : UNVISITED;
        previous = { ...merge, status: Math.max(predictedExit, ...exitStates) };
        return;
      }

      const card = cards.get(id);
      if (!card) return;
      let lineStatus = nodeStatus(id);
      const isGoto = node.typeId === NODE_TYPE.GOTO;
      const jumped = isGoto && node.execCount > 0 && node.selectNodeId;

      if (isGoto && !jumped && lineStatus === UNVISITED) {
        // 未命中条件的跳转可能不在节点集合里，但前后均已到达时仍画出顺序路径。
        let successorStatus = nextStatus;

        for (let i = index + 1; i < ids.length; i += 1) {
          const successor = nodes[ids[i]];
          if (successor.typeId !== NODE_TYPE.GOTO || successor.execCount > 0 || nodeStatus(ids[i])) break;
          successorStatus = i + 1 < ids.length ? arrivalStatus(ids[i + 1]) : (exit?.status ?? UNVISITED);
        }

        lineStatus = Math.min(previous?.status || UNVISITED, successorStatus);
      }

      const isCurrent = status.get(id) === CURRENT;
      edge(previous, { x: card.x, y: card.top, status: isCurrent ? EXECUTED : lineStatus }, turnY);

      // 本轮尚未完成，已确认走过的历史出线仍保留高亮。
      if (isCurrent && node.execCount > 1 && nextId && status.get(nextId) === EXECUTED) lineStatus = EXECUTED;

      if (jumped && lineStatus === EXECUTED) {
        const predecessorId = ids[index - 1];
        const predecessor = nodes[predecessorId];
        const predecessorCount = Number(predecessor?.execCount);
        const successors = workSuccessors.get(predecessorId) || [];
        // 次数差也可能来自其他退回路径。办理历史覆盖每次执行，且下一站都是回跳目标时，不高亮正常出口。
        const onlyReturned =
          (nextId || exit?.nextId) !== node.selectNodeId &&
          successors.length >= predecessorCount &&
          successors.every(id => id === node.selectNodeId);

        // 历史未覆盖的场景沿用次数差，下一轮出口仍依据预判。
        if (
          !predecessor ||
          predecessor.nextId !== id ||
          nodeStatus(predecessorId) !== EXECUTED ||
          !(predecessorCount > Number(node.execCount)) ||
          onlyReturned
        ) {
          const predictsExit = nextStatus === PREDICTED && predictedGotoIds.has(id) && node.operateCondition?.length;
          lineStatus = predictsExit ? PREDICTED : UNVISITED;
        }
      }

      previous = { x: card.x, y: card.bottom, status: lineStatus };
    });

    if (!exit) return UNVISITED;
    if (isBranch && ids.length === 0) return UNVISITED;
    return edge(previous, exit, isBranch ? exit.y : undefined);
  };

  const end = cards.get(END_ID);
  const endStatus = status.has(END_ID) ? nodeStatus(END_ID) : hasPrediction ? PREDICTED : EXECUTED;
  drawSequence(sequence(startId), undefined, end && { x: end.x, y: end.top, status: endStatus });

  const leftEdge = Math.min(...Array.from(cards.values(), card => card.left));
  const rightEdge = Math.max(...Array.from(cards.values(), card => card.right));
  getReturnRoutes(nodes, status, cards).forEach(({ node, left, lane, sideIndex, sideCount }) => {
    const from = cards.get(node.id);
    const to = cards.get(node.selectNodeId);
    const direction = left ? -1 : 1;
    const laneX = (left ? leftEdge : rightEdge) + direction * (72 + lane * GOTO_LINE_GAP);
    const property = left ? 'left' : 'right';
    const targetX = to[property];
    const startY = (from.top + from.bottom) / 2;
    const height = to.headerHeight || to.bottom - to.top;
    const spacing = Math.min(12, Math.max(0, height - 16) / Math.max(1, sideCount - 1));
    const endY = to.targetY + (sideIndex - (sideCount - 1) / 2) * spacing;
    const arrowX = targetX + direction * 8;
    lines.push({
      status: EXECUTED,
      path: `M ${from[property]} ${startY} H ${laneX} V ${endY} H ${targetX}`,
      arrow: `M ${arrowX} ${endY - 8} L ${targetX} ${endY} L ${arrowX} ${endY + 8}`,
      length: Math.abs(laneX - from[property]) + Math.abs(endY - startY) + Math.abs(targetX - laneX),
    });
  });

  return lines.sort((a, b) => a.status - b.status).map(line => ({ ...line, status: LINE_STATES[line.status] }));
}

export function measureFlowChart(content, status, currentId) {
  const rect = content.getBoundingClientRect();
  if (!rect.width || !content.offsetWidth) return;

  const scale = rect.width / content.offsetWidth;
  const cards = new Map();
  const branches = new Map();

  content.querySelectorAll('.workflowBox[data-id], .workflowBranch[data-id]').forEach(box => {
    const id = box.dataset.id;

    if (box.classList.contains('workflowBranch')) {
      const bounds = box.getBoundingClientRect();
      branches.set(id, {
        x: (bounds.left + bounds.width / 2 - rect.left) / scale,
        top: (bounds.top - rect.top) / scale,
        bottom: (bounds.bottom - rect.top) / scale,
      });
      return;
    }

    const card = box.firstElementChild;
    if (!card) return;
    box.dataset.flowChartState = getCardState(status, id, currentId);
    const bounds = card.getBoundingClientRect();
    const header = card.querySelector(':scope > .workflowName')?.getBoundingClientRect() || bounds;
    cards.set(id, {
      x: (bounds.left + bounds.width / 2 - rect.left) / scale,
      left: (bounds.left - rect.left) / scale,
      right: (bounds.right - rect.left) / scale,
      top: (bounds.top - rect.top) / scale,
      bottom: (bounds.bottom - rect.top) / scale,
      targetY: (header.top + header.height / 2 - rect.top) / scale,
      headerHeight: header.height / scale,
    });
  });

  return { cards, branches };
}
