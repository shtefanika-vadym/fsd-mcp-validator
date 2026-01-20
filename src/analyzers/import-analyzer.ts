import { parseFile } from "./ast-parser.js";
import {
  detectLayer,
  resolveImportPath,
  isInternalImport,
} from "../utils/path-utils.js";
import type { LayerName } from "../models/layer.js";

export type ImportAnalysis = {
  filePath: string;
  sourceLayer: LayerName | null;
  imports: ImportDetail[];
};

export type ImportDetail = {
  importPath: string;
  resolvedPath: string;
  targetLayer: LayerName | null;
  isInternal: boolean;
  isCrossFeature: boolean;
  isPublicApi: boolean;
  imported: string[];
};

export async function analyzeImports(
  filePath: string,
  srcPath: string,
): Promise<ImportAnalysis> {
  const ast = await parseFile(filePath);
  const sourceLayer = detectLayer(filePath, srcPath);

  const imports: ImportDetail[] = [];

  for (const imp of ast.imports) {
    const isInternal = isInternalImport(imp.source);
    const resolvedPath = resolveImportPath(imp.source, filePath, srcPath);
    const targetLayer = detectLayer(resolvedPath, srcPath);

    const isCrossFeature =
      imp.source.startsWith("@/features/") &&
      !imp.source.startsWith(`@/features/${getFeatureNameFromPath(filePath)}`);

    const isPublicApi = /^@\/(features|entities)\/[^/]+$/.test(imp.source);

    imports.push({
      importPath: imp.source,
      resolvedPath,
      targetLayer,
      isInternal,
      isCrossFeature,
      isPublicApi,
      imported: imp.imported,
    });
  }

  return {
    filePath,
    sourceLayer,
    imports,
  };
}

function getFeatureNameFromPath(filePath: string): string | null {
  const match = filePath.match(/\/(features|entities)\/([^/]+)\//);
  return match ? match[2] : null;
}

export async function findCrossLayerImports(
  filePath: string,
  srcPath: string,
): Promise<ImportDetail[]> {
  const analysis = await analyzeImports(filePath, srcPath);

  if (!analysis.sourceLayer) {
    return [];
  }

  const { LAYER_HIERARCHY } = await import("../models/layer.js");

  return analysis.imports.filter((imp) => {
    if (!imp.targetLayer) {
      return false;
    }

    // Check if importing from a higher layer (violation)
    return (
      LAYER_HIERARCHY[analysis.sourceLayer!] < LAYER_HIERARCHY[imp.targetLayer]
    );
  });
}
