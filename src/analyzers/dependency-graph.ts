import type { Feature } from "../models/feature.js";
import type { Entity } from "../models/entity.js";
import { analyzeImports } from "./import-analyzer.js";
import { findFiles } from "../utils/file-utils.js";

export type DependencyNode = {
  id: string;
  type: "feature" | "entity";
  dependencies: string[];
};

export type DependencyGraph = {
  nodes: Map<string, DependencyNode>;
  edges: Array<{ from: string; to: string }>;
};

export type CircularDependency = {
  path: string[];
};

function processDependencyImport(
  imp: { importPath: string },
  sourceName: string,
  nodes: Map<string, DependencyNode>,
  edges: Array<{ from: string; to: string }>,
): void {
  const match = imp.importPath.match(/^@\/(features|entities)\/([^/]+)/);
  if (!match) {
    return;
  }

  const [, , targetName] = match;
  if (targetName === sourceName || !nodes.has(targetName)) {
    return;
  }

  if (!nodes.get(sourceName)!.dependencies.includes(targetName)) {
    nodes.get(sourceName)!.dependencies.push(targetName);
    edges.push({ from: sourceName, to: targetName });
  }
}

async function analyzeSliceDependencies(
  name: string,
  slicePath: string,
  srcPath: string,
  nodes: Map<string, DependencyNode>,
  edges: Array<{ from: string; to: string }>,
): Promise<void> {
  const files = await findFiles("**/*.{ts,tsx}", slicePath);

  for (const file of files) {
    const analysis = await analyzeImports(file, srcPath);
    for (const imp of analysis.imports) {
      processDependencyImport(imp, name, nodes, edges);
    }
  }
}

export async function buildDependencyGraph(
  features: Map<string, Feature>,
  entities: Map<string, Entity>,
  srcPath: string,
): Promise<DependencyGraph> {
  const nodes = new Map<string, DependencyNode>();
  const edges: Array<{ from: string; to: string }> = [];

  // Initialize nodes
  for (const [name] of features) {
    nodes.set(name, {
      id: name,
      type: "feature",
      dependencies: [],
    });
  }

  for (const [name] of entities) {
    nodes.set(name, {
      id: name,
      type: "entity",
      dependencies: [],
    });
  }

  // Analyze dependencies
  for (const [name, feature] of features) {
    await analyzeSliceDependencies(name, feature.path, srcPath, nodes, edges);
  }

  for (const [name, entity] of entities) {
    await analyzeSliceDependencies(name, entity.path, srcPath, nodes, edges);
  }

  return { nodes, edges };
}

export function findCircularDependencies(
  graph: DependencyGraph,
): CircularDependency[] {
  const cycles: CircularDependency[] = [];
  const visited = new Set<string>();
  const recStack = new Set<string>();

  function dfs(nodeId: string, path: string[]): void {
    visited.add(nodeId);
    recStack.add(nodeId);
    path.push(nodeId);

    const node = graph.nodes.get(nodeId);
    if (node) {
      for (const dep of node.dependencies) {
        if (!visited.has(dep)) {
          dfs(dep, [...path]);
        } else if (recStack.has(dep)) {
          // Found a cycle
          const cycleStart = path.indexOf(dep);
          cycles.push({
            path: [...path.slice(cycleStart), dep],
          });
        }
      }
    }

    recStack.delete(nodeId);
  }

  for (const nodeId of graph.nodes.keys()) {
    if (!visited.has(nodeId)) {
      dfs(nodeId, []);
    }
  }

  return cycles;
}

export function calculateCouplingMetrics(graph: DependencyGraph): {
  nodeMetrics: Map<
    string,
    { inDegree: number; outDegree: number; coupling: number }
  >;
  averageCoupling: number;
} {
  const nodeMetrics = new Map<
    string,
    { inDegree: number; outDegree: number; coupling: number }
  >();

  // Initialize metrics
  for (const nodeId of graph.nodes.keys()) {
    nodeMetrics.set(nodeId, { inDegree: 0, outDegree: 0, coupling: 0 });
  }

  // Calculate in-degree and out-degree
  for (const edge of graph.edges) {
    const fromMetrics = nodeMetrics.get(edge.from)!;
    const toMetrics = nodeMetrics.get(edge.to)!;

    fromMetrics.outDegree++;
    toMetrics.inDegree++;
  }

  // Calculate coupling (sum of in-degree and out-degree)
  let totalCoupling = 0;
  for (const [, metrics] of nodeMetrics) {
    metrics.coupling = metrics.inDegree + metrics.outDegree;
    totalCoupling += metrics.coupling;
  }

  const averageCoupling =
    graph.nodes.size > 0 ? totalCoupling / graph.nodes.size : 0;

  return { nodeMetrics, averageCoupling };
}
