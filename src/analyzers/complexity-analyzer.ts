import type { ValidationContext } from "../models/validation-context.js";
import type { DependencyGraph } from "./dependency-graph.js";
import { findFiles } from "../utils/file-utils.js";
import { analyzeImports } from "./import-analyzer.js";

export type ComplexityMetrics = {
  avgFilesPerFeature: number;
  avgFilesPerEntity: number;
  avgExportsPerFeature: number;
  avgExportsPerEntity: number;
  avgImportsPerFile: number;
  largestFeature: { name: string; fileCount: number };
  largestEntity: { name: string; fileCount: number };
  mostConnectedFeature: { name: string; connections: number };
  leastConnectedFeature: { name: string; connections: number };
  dependencyDepth: number; // Max depth in dependency tree
  totalFiles: number;
  filesPerSlice: Map<string, number>;
};

export async function calculateComplexityMetrics(
  context: ValidationContext,
  graph: DependencyGraph,
): Promise<ComplexityMetrics> {
  const filesPerSlice = new Map<string, number>();
  let totalFiles = 0;

  // Count files per feature
  for (const [name, feature] of context.features) {
    const files = await findFiles("**/*.{ts,tsx}", feature.path);
    filesPerSlice.set(name, files.length);
    totalFiles += files.length;
  }

  // Count files per entity
  for (const [name, entity] of context.entities) {
    const files = await findFiles("**/*.{ts,tsx}", entity.path);
    filesPerSlice.set(name, files.length);
    totalFiles += files.length;
  }

  // Calculate averages for features
  const featureFileCounts = Array.from(context.features.keys()).map(
    (name) => filesPerSlice.get(name) || 0,
  );
  const avgFilesPerFeature =
    featureFileCounts.length > 0
      ? featureFileCounts.reduce((a, b) => a + b, 0) / featureFileCounts.length
      : 0;

  const featureExportCounts = Array.from(context.features.values()).map(
    (f) => f.publicApi.length,
  );
  const avgExportsPerFeature =
    featureExportCounts.length > 0
      ? featureExportCounts.reduce((a, b) => a + b, 0) /
        featureExportCounts.length
      : 0;

  // Calculate averages for entities
  const entityFileCounts = Array.from(context.entities.keys()).map(
    (name) => filesPerSlice.get(name) || 0,
  );
  const avgFilesPerEntity =
    entityFileCounts.length > 0
      ? entityFileCounts.reduce((a, b) => a + b, 0) / entityFileCounts.length
      : 0;

  const entityExportCounts = Array.from(context.entities.values()).map(
    (e) => e.publicApi.length,
  );
  const avgExportsPerEntity =
    entityExportCounts.length > 0
      ? entityExportCounts.reduce((a, b) => a + b, 0) /
        entityExportCounts.length
      : 0;

  // Find largest feature
  let largestFeature = { name: "N/A", fileCount: 0 };
  for (const [name] of context.features) {
    const fileCount = filesPerSlice.get(name) || 0;
    if (fileCount > largestFeature.fileCount) {
      largestFeature = { name, fileCount };
    }
  }

  // Find largest entity
  let largestEntity = { name: "N/A", fileCount: 0 };
  for (const [name] of context.entities) {
    const fileCount = filesPerSlice.get(name) || 0;
    if (fileCount > largestEntity.fileCount) {
      largestEntity = { name, fileCount };
    }
  }

  // Calculate connection counts
  const connectionCounts = new Map<string, number>();
  for (const [nodeId, node] of graph.nodes) {
    let inDegree = 0;
    for (const edge of graph.edges) {
      if (edge.to === nodeId) {
        inDegree++;
      }
    }
    connectionCounts.set(nodeId, node.dependencies.length + inDegree);
  }

  // Find most and least connected features
  let mostConnectedFeature = { name: "N/A", connections: 0 };
  let leastConnectedFeature = { name: "N/A", connections: Infinity };

  for (const [name] of context.features) {
    const connections = connectionCounts.get(name) || 0;
    if (connections > mostConnectedFeature.connections) {
      mostConnectedFeature = { name, connections };
    }
    if (connections < leastConnectedFeature.connections) {
      leastConnectedFeature = { name, connections };
    }
  }

  if (leastConnectedFeature.connections === Infinity) {
    leastConnectedFeature = { name: "N/A", connections: 0 };
  }

  // Calculate average imports per file
  let totalImports = 0;
  let fileCount = 0;

  for (const [, feature] of context.features) {
    const files = await findFiles("**/*.{ts,tsx}", feature.path);
    for (const file of files) {
      const analysis = await analyzeImports(file, context.srcPath);
      totalImports += analysis.imports.length;
      fileCount++;
    }
  }

  for (const [, entity] of context.entities) {
    const files = await findFiles("**/*.{ts,tsx}", entity.path);
    for (const file of files) {
      const analysis = await analyzeImports(file, context.srcPath);
      totalImports += analysis.imports.length;
      fileCount++;
    }
  }

  const avgImportsPerFile = fileCount > 0 ? totalImports / fileCount : 0;

  // Calculate dependency depth
  const dependencyDepth = calculateMaxDependencyDepth(graph);

  return {
    avgFilesPerFeature,
    avgFilesPerEntity,
    avgExportsPerFeature,
    avgExportsPerEntity,
    avgImportsPerFile,
    largestFeature,
    largestEntity,
    mostConnectedFeature,
    leastConnectedFeature,
    dependencyDepth,
    totalFiles,
    filesPerSlice,
  };
}

function calculateMaxDependencyDepth(graph: DependencyGraph): number {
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

export function getComplexityAssessment(metrics: ComplexityMetrics): {
  score: number;
  level: "Low" | "Moderate" | "High" | "Very High";
  insights: string[];
} {
  const insights: string[] = [];
  let complexityPoints = 0;

  // Assess file count per feature
  if (metrics.avgFilesPerFeature > 20) {
    complexityPoints += 20;
    insights.push(
      `High average files per feature (${metrics.avgFilesPerFeature.toFixed(1)}) - consider breaking down large features`,
    );
  } else if (metrics.avgFilesPerFeature > 10) {
    complexityPoints += 10;
    insights.push(
      `Moderate files per feature (${metrics.avgFilesPerFeature.toFixed(1)}) - monitor feature growth`,
    );
  } else {
    insights.push(
      `Good feature size (${metrics.avgFilesPerFeature.toFixed(1)} files per feature on average)`,
    );
  }

  // Assess dependency depth
  if (metrics.dependencyDepth > 5) {
    complexityPoints += 25;
    insights.push(
      `Deep dependency chains (${metrics.dependencyDepth} levels) - makes code harder to understand`,
    );
  } else if (metrics.dependencyDepth > 3) {
    complexityPoints += 10;
    insights.push(
      `Moderate dependency depth (${metrics.dependencyDepth} levels) - acceptable but monitor growth`,
    );
  } else {
    insights.push(
      `Shallow dependency tree (${metrics.dependencyDepth} levels) - easy to understand`,
    );
  }

  // Assess imports per file
  if (metrics.avgImportsPerFile > 15) {
    complexityPoints += 15;
    insights.push(
      `High imports per file (${metrics.avgImportsPerFile.toFixed(1)}) - files may be doing too much`,
    );
  } else if (metrics.avgImportsPerFile > 8) {
    complexityPoints += 5;
    insights.push(
      `Moderate imports per file (${metrics.avgImportsPerFile.toFixed(1)}) - acceptable complexity`,
    );
  }

  // Assess most connected feature
  if (metrics.mostConnectedFeature.connections > 10) {
    complexityPoints += 20;
    insights.push(
      `"${metrics.mostConnectedFeature.name}" is highly coupled (${metrics.mostConnectedFeature.connections} connections)`,
    );
  } else if (metrics.mostConnectedFeature.connections > 5) {
    complexityPoints += 10;
    insights.push(
      `"${metrics.mostConnectedFeature.name}" has moderate coupling (${metrics.mostConnectedFeature.connections} connections)`,
    );
  }

  // Determine complexity level
  let level: "Low" | "Moderate" | "High" | "Very High";
  if (complexityPoints >= 60) {
    level = "Very High";
  } else if (complexityPoints >= 40) {
    level = "High";
  } else if (complexityPoints >= 20) {
    level = "Moderate";
  } else {
    level = "Low";
  }

  return {
    score: complexityPoints,
    level,
    insights,
  };
}
