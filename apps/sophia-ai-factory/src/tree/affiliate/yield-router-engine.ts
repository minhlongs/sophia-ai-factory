export type YieldNode = {
  id: string;
  isDead: boolean;
};

export type YieldEdge = {
  from: string;
  to: string;
  epc: number;     // Earnings per click
  penalty: number; // Penalty / cost
};

export type YieldGraph = {
  nodes: YieldNode[];
  edges: YieldEdge[];
};

export type YieldRouteResult = {
  path: string[];
  maxNetYield: number;
};

function relaxYieldEdges(
  edges: YieldEdge[],
  dist: Map<string, number>,
  prev: Map<string, string>,
): boolean {
  let updated = false;
  for (const edge of edges) {
    const currentDistU = dist.get(edge.from) ?? -Infinity;
    const currentDistV = dist.get(edge.to) ?? -Infinity;
    const candidate = currentDistU + (edge.epc - edge.penalty);
    if (currentDistU !== -Infinity && candidate > currentDistV) {
      dist.set(edge.to, candidate);
      prev.set(edge.to, edge.from);
      updated = true;
    }
  }
  return updated;
}

function reconstructYieldPath(
  prev: Map<string, string>,
  startNodeId: string,
  endNodeId: string,
): string[] {
  const path: string[] = [];
  let curr = endNodeId;
  while (curr !== startNodeId) {
    path.push(curr);
    curr = prev.get(curr)!;
  }
  path.push(startNodeId);
  path.reverse();
  return path;
}

/**
 * Finds the optimal path in a DAG from startNode to any valid leaf node
 * or a specific endNode to maximize (epc - penalty), avoiding dead nodes.
 */
export function calculateOptimalYieldRoute(
  graph: YieldGraph,
  startNodeId: string,
  endNodeId: string
): YieldRouteResult | null {
  const deadNodes = new Set(graph.nodes.filter((n) => n.isDead).map((n) => n.id));
  if (deadNodes.has(startNodeId) || deadNodes.has(endNodeId)) return null;

  const dist = new Map<string, number>();
  const prev = new Map<string, string>();
  for (const node of graph.nodes) {
    dist.set(node.id, -Infinity);
  }
  dist.set(startNodeId, 0);

  const edges = graph.edges.filter((e) => !deadNodes.has(e.from) && !deadNodes.has(e.to));
  for (let i = 0; i < graph.nodes.length - 1; i++) {
    if (!relaxYieldEdges(edges, dist, prev)) break;
  }

  const endYield = dist.get(endNodeId);
  if (endYield === undefined || endYield === -Infinity) return null;

  return {
    path: reconstructYieldPath(prev, startNodeId, endNodeId),
    maxNetYield: endYield,
  };
}
