import type { ValidationContext } from "../models/validation-context.js";
import type { DependencyGraph, DependencyNode } from "./dependency-graph.js";
import { findFiles } from "../utils/file-utils.js";

export type ArchitecturePattern = {
  name: string;
  type: "positive" | "negative"; // positive = good pattern, negative = anti-pattern
  description: string;
  instances: string[]; // Files/features exhibiting this pattern
  impact: "high" | "medium" | "low";
  recommendation?: string;
};

export async function detectPatterns(
  context: ValidationContext,
  graph: DependencyGraph,
): Promise<ArchitecturePattern[]> {
  const patterns: ArchitecturePattern[] = [];

  // Detect "God Feature" anti-pattern
  for (const [name, feature] of context.features) {
    if (feature.publicApi.length > 15) {
      patterns.push({
        name: "God Feature",
        type: "negative",
        description: `Feature "${name}" has ${feature.publicApi.length} public exports, indicating it may be doing too much`,
        instances: [name],
        impact: "medium",
        recommendation:
          "Consider splitting into multiple smaller, focused features with single responsibilities",
      });
    }
  }

  // Detect "Minimal Public API" positive pattern
  for (const [name, feature] of context.features) {
    if (feature.publicApi.length > 0 && feature.publicApi.length <= 5) {
      patterns.push({
        name: "Minimal Public API",
        type: "positive",
        description: `Feature "${name}" has a clean, minimal public API with ${feature.publicApi.length} exports`,
        instances: [name],
        impact: "low",
      });
    }
  }

  // Detect "Hub Feature" anti-pattern (high in-degree)
  const hubThreshold = 3; // More than 3 features depending on this one
  for (const [nodeId, node] of graph.nodes) {
    let inDegree = 0;
    for (const edge of graph.edges) {
      if (edge.to === nodeId) {
        inDegree++;
      }
    }

    if (inDegree > hubThreshold && node.type === "feature") {
      const feature = context.features.get(nodeId);
      if (feature && !feature.config.isCrossFeature) {
        patterns.push({
          name: "Hub Feature (Not Marked Cross-Feature)",
          type: "negative",
          description: `Feature "${nodeId}" is used by ${inDegree} other features but not marked as cross-feature`,
          instances: [nodeId],
          impact: "high",
          recommendation: `Mark "${nodeId}" as a cross-feature (isCrossFeature: true) and add usage documentation`,
        });
      }
    }
  }

  // Detect "Proper Cross-Feature Usage" positive pattern
  for (const [name, feature] of context.features) {
    if (feature.config.isCrossFeature && feature.hasUsageDoc) {
      patterns.push({
        name: "Well-Documented Cross-Feature",
        type: "positive",
        description: `Feature "${name}" is properly marked as cross-feature with usage documentation`,
        instances: [name],
        impact: "low",
      });
    }
  }

  // Detect "Orphan Feature" - feature with no dependencies and nothing depends on it
  for (const [nodeId, node] of graph.nodes) {
    if (node.type === "feature") {
      let inDegree = 0;
      for (const edge of graph.edges) {
        if (edge.to === nodeId) {
          inDegree++;
        }
      }

      if (node.dependencies.length === 0 && inDegree === 0) {
        patterns.push({
          name: "Isolated Feature",
          type: "negative",
          description: `Feature "${nodeId}" has no dependencies and is not used by other features - may be dead code or incomplete`,
          instances: [nodeId],
          impact: "low",
          recommendation:
            "Verify if this feature is actively used or consider removing if obsolete",
        });
      }
    }
  }

  // Detect "Heavy Coupling" anti-pattern
  for (const [nodeId, node] of graph.nodes) {
    const totalConnections = node.dependencies.length;

    // Count incoming connections
    let inDegree = 0;
    for (const edge of graph.edges) {
      if (edge.to === nodeId) {
        inDegree++;
      }
    }

    const coupling = totalConnections + inDegree;
    if (coupling > 8) {
      patterns.push({
        name: "Heavy Coupling",
        type: "negative",
        description: `"${nodeId}" has ${coupling} total connections (${node.dependencies.length} out, ${inDegree} in) - highly coupled`,
        instances: [nodeId],
        impact: "high",
        recommendation:
          "Reduce dependencies by moving shared logic to entities or creating abstraction layers",
      });
    }
  }

  // Detect "Clean Separation" positive pattern - features only depend on entities
  for (const [nodeId, node] of graph.nodes) {
    if (node.type === "feature" && node.dependencies.length > 0) {
      const allDepsAreEntities = node.dependencies.every((dep) => {
        const depNode = graph.nodes.get(dep);
        return depNode?.type === "entity";
      });

      if (allDepsAreEntities) {
        patterns.push({
          name: "Clean Feature-Entity Separation",
          type: "positive",
          description: `Feature "${nodeId}" only depends on entities, following clean architecture principles`,
          instances: [nodeId],
          impact: "low",
        });
      }
    }
  }

  // Detect "Deep Dependency Chain" anti-pattern
  const maxDepth = calculateMaxDependencyDepth(
    graph,
    (nodeId) => graph.nodes.get(nodeId)!,
  );
  if (maxDepth > 4) {
    const deepChains = findDeepDependencyChains(graph, 4);
    if (deepChains.length > 0) {
      patterns.push({
        name: "Deep Dependency Chain",
        type: "negative",
        description: `Maximum dependency depth is ${maxDepth} levels, which makes the codebase harder to understand`,
        instances: deepChains,
        impact: "medium",
        recommendation:
          "Flatten dependency chains by introducing intermediate abstractions",
      });
    }
  }

  // Detect "Missing Index Files" anti-pattern
  for (const [name, feature] of context.features) {
    const indexFiles = await findFiles("index.{ts,tsx}", feature.path);
    if (indexFiles.length === 0) {
      patterns.push({
        name: "Missing Public API",
        type: "negative",
        description: `Feature "${name}" is missing an index.ts file for public API exports`,
        instances: [name],
        impact: "high",
        recommendation:
          "Create an index.ts file to explicitly define the public API",
      });
    }
  }

  return patterns;
}

function calculateMaxDependencyDepth(
  graph: DependencyGraph,
  getNode: (id: string) => DependencyNode,
): number {
  const visited = new Map<string, number>();

  function dfs(nodeId: string, visitedInPath: Set<string>): number {
    // Prevent infinite loops from circular dependencies
    if (visitedInPath.has(nodeId)) {
      return 0;
    }

    if (visited.has(nodeId)) {
      return visited.get(nodeId)!;
    }

    const node = getNode(nodeId);
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    if (!node || node.dependencies.length === 0) {
      visited.set(nodeId, 1);
      return 1;
    }

    const newVisitedInPath = new Set(visitedInPath);
    newVisitedInPath.add(nodeId);

    let maxDepth = 0;
    for (const dep of node.dependencies) {
      const depth = dfs(dep, newVisitedInPath);
      maxDepth = Math.max(maxDepth, depth);
    }

    const totalDepth = maxDepth + 1;
    visited.set(nodeId, totalDepth);
    return totalDepth;
  }

  let maxDepth = 0;
  for (const nodeId of graph.nodes.keys()) {
    const depth = dfs(nodeId, new Set());
    maxDepth = Math.max(maxDepth, depth);
  }

  return maxDepth;
}

function findDeepDependencyChains(
  graph: DependencyGraph,
  threshold: number,
): string[] {
  const deepChains: string[] = [];
  const visited = new Map<string, number>();

  function dfs(nodeId: string, visitedInPath: Set<string>): number {
    // Prevent infinite loops from circular dependencies
    if (visitedInPath.has(nodeId)) {
      return 0;
    }

    if (visited.has(nodeId)) {
      return visited.get(nodeId)!;
    }

    const node = graph.nodes.get(nodeId);
    if (!node || node.dependencies.length === 0) {
      visited.set(nodeId, 1);
      return 1;
    }

    const newVisitedInPath = new Set(visitedInPath);
    newVisitedInPath.add(nodeId);

    let maxDepth = 0;
    for (const dep of node.dependencies) {
      const depDepth = dfs(dep, newVisitedInPath);
      maxDepth = Math.max(maxDepth, depDepth);
    }

    const totalDepth = maxDepth + 1;
    visited.set(nodeId, totalDepth);

    if (totalDepth > threshold) {
      deepChains.push(nodeId);
    }

    return totalDepth;
  }

  for (const nodeId of graph.nodes.keys()) {
    dfs(nodeId, new Set());
  }

  return deepChains;
}
