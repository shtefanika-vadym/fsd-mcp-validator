import type {
  DependencyGraph,
  CircularDependency,
} from "../analyzers/dependency-graph.js";
import { calculateCouplingMetrics } from "../analyzers/dependency-graph.js";

export type GraphFormat = "mermaid" | "dot" | "d3";

export type D3Node = {
  id: string;
  type: "feature" | "entity";
  coupling: number;
  group: number;
};

export type D3Link = {
  source: string;
  target: string;
};

export type D3Graph = {
  nodes: D3Node[];
  links: D3Link[];
};

/**
 * Render dependency graph in Mermaid diagram format
 */
export function renderMermaidGraph(
  graph: DependencyGraph,
  circularDeps: CircularDependency[] = [],
): string {
  let result = `graph LR\n`;

  const metrics = calculateCouplingMetrics(graph);
  const maxCoupling = Math.max(
    ...Array.from(metrics.nodeMetrics.values()).map((m) => m.coupling),
  );

  // Get circular dependency nodes
  const circularNodes = new Set<string>();
  for (const cycle of circularDeps) {
    for (const node of cycle.path) {
      circularNodes.add(node);
    }
  }

  // Define node styles
  for (const [nodeId, node] of graph.nodes) {
    const nodeMetrics = metrics.nodeMetrics.get(nodeId)!;
    const coupling = nodeMetrics.coupling;
    const isCircular = circularNodes.has(nodeId);

    let style = "";
    if (isCircular) {
      style = ":::circular";
    } else if (coupling > maxCoupling * 0.7) {
      style = ":::highCoupling";
    } else if (coupling > maxCoupling * 0.4) {
      style = ":::mediumCoupling";
    }

    const shape = node.type === "feature" ? `[${nodeId}]` : `(${nodeId})`;
    result += `  ${nodeId}${shape}${style}\n`;
  }

  result += `\n`;

  // Add edges
  for (const edge of graph.edges) {
    result += `  ${edge.from} --> ${edge.to}\n`;
  }

  // Add style definitions
  result += `\n`;
  result += `  classDef circular fill:#ff6b6b,stroke:#c92a2a,stroke-width:3px\n`;
  result += `  classDef highCoupling fill:#ffa94d,stroke:#e67700,stroke-width:2px\n`;
  result += `  classDef mediumCoupling fill:#ffe066,stroke:#f08c00,stroke-width:1px\n`;

  return result;
}

/**
 * Render dependency graph in DOT format (for Graphviz)
 */
export function renderDotGraph(
  graph: DependencyGraph,
  circularDeps: CircularDependency[] = [],
): string {
  let result = `digraph Dependencies {\n`;
  result += `  rankdir=LR;\n`;
  result += `  node [shape=box, style=rounded];\n\n`;

  const metrics = calculateCouplingMetrics(graph);
  const maxCoupling = Math.max(
    ...Array.from(metrics.nodeMetrics.values()).map((m) => m.coupling),
  );

  // Get circular dependency nodes
  const circularNodes = new Set<string>();
  for (const cycle of circularDeps) {
    for (const node of cycle.path) {
      circularNodes.add(node);
    }
  }

  // Define nodes
  for (const [nodeId, node] of graph.nodes) {
    const nodeMetrics = metrics.nodeMetrics.get(nodeId)!;
    const coupling = nodeMetrics.coupling;
    const isCircular = circularNodes.has(nodeId);

    let color = "#e3f2fd"; // default light blue
    let borderColor = "#1976d2";
    let borderWidth = 1;

    if (isCircular) {
      color = "#ffebee";
      borderColor = "#c62828";
      borderWidth = 3;
    } else if (coupling > maxCoupling * 0.7) {
      color = "#fff3e0";
      borderColor = "#e65100";
      borderWidth = 2;
    } else if (coupling > maxCoupling * 0.4) {
      color = "#fffde7";
      borderColor = "#f57f17";
      borderWidth = 1;
    }

    const shape = node.type === "feature" ? "box" : "ellipse";
    const label = `${nodeId}\\n(coupling: ${coupling})`;

    result += `  "${nodeId}" [shape=${shape}, label="${label}", fillcolor="${color}", color="${borderColor}", penwidth=${borderWidth}, style="filled,rounded"];\n`;
  }

  result += `\n`;

  // Add edges
  for (const edge of graph.edges) {
    result += `  "${edge.from}" -> "${edge.to}";\n`;
  }

  result += `}\n`;

  return result;
}

/**
 * Render dependency graph in D3-compatible JSON format
 */
export function renderD3Json(
  graph: DependencyGraph,
  circularDeps: CircularDependency[] = [],
): string {
  const metrics = calculateCouplingMetrics(graph);

  // Get circular dependency nodes
  const circularNodes = new Set<string>();
  for (const cycle of circularDeps) {
    for (const node of cycle.path) {
      circularNodes.add(node);
    }
  }

  // Create nodes
  const nodes: D3Node[] = [];
  for (const [nodeId, node] of graph.nodes) {
    const nodeMetrics = metrics.nodeMetrics.get(nodeId)!;
    const group = isCircular(nodeId) ? 1 : node.type === "feature" ? 2 : 3;

    function isCircular(id: string): boolean {
      return circularNodes.has(id);
    }

    nodes.push({
      id: nodeId,
      type: node.type,
      coupling: nodeMetrics.coupling,
      group,
    });
  }

  // Create links
  const links: D3Link[] = graph.edges.map((edge) => ({
    source: edge.from,
    target: edge.to,
  }));

  const d3Graph: D3Graph = { nodes, links };

  return JSON.stringify(d3Graph, null, 2);
}

/**
 * Render circular dependencies in a readable format
 */
export function renderCircularDependencies(
  circularDeps: CircularDependency[],
): string {
  if (circularDeps.length === 0) {
    return "No circular dependencies detected.";
  }

  let result = `## Circular Dependencies (${circularDeps.length})\n\n`;

  for (let i = 0; i < circularDeps.length; i++) {
    const cycle = circularDeps[i];
    result += `### Cycle ${i + 1}\n\n`;
    result += `\`\`\`\n`;
    result += cycle.path.join(" → ");
    result += `\n\`\`\`\n\n`;
  }

  return result;
}

/**
 * Render coupling metrics in a table format
 */
export function renderCouplingMetrics(graph: DependencyGraph): string {
  const metrics = calculateCouplingMetrics(graph);

  let result = `## Coupling Metrics\n\n`;
  result += `**Average Coupling:** ${metrics.averageCoupling.toFixed(2)}\n\n`;
  result += `| Node | Type | In-Degree | Out-Degree | Coupling |\n`;
  result += `|------|------|-----------|------------|----------|\n`;

  // Sort by coupling (highest first)
  const sortedNodes = Array.from(graph.nodes.entries()).sort((a, b) => {
    const aMetrics = metrics.nodeMetrics.get(a[0])!;
    const bMetrics = metrics.nodeMetrics.get(b[0])!;
    return bMetrics.coupling - aMetrics.coupling;
  });

  for (const [nodeId, node] of sortedNodes) {
    const nodeMetrics = metrics.nodeMetrics.get(nodeId)!;
    result += `| ${nodeId} | ${node.type} | ${nodeMetrics.inDegree} | ${nodeMetrics.outDegree} | ${nodeMetrics.coupling} |\n`;
  }

  return result;
}
