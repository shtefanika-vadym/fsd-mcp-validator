import { basename, dirname, relative, resolve, sep } from "path";
import type { LayerName } from "../models/layer.js";
import { LAYER_HIERARCHY } from "../models/layer.js";

export function detectLayer(
  filePath: string,
  srcPath: string,
): LayerName | null {
  const relativePath = relative(srcPath, filePath);
  const parts = relativePath.split(sep);

  if (parts.length === 0) {
    return null;
  }

  const potentialLayer = parts[0] as LayerName;
  return potentialLayer in LAYER_HIERARCHY ? potentialLayer : null;
}

export function getSliceName(
  filePath: string,
  layerPath: string,
): string | null {
  const relativePath = relative(layerPath, filePath);
  const parts = relativePath.split(sep);

  return parts.length > 0 ? parts[0] : null;
}

export function isInternalImport(importPath: string): boolean {
  // Internal imports start with './' or '../'
  return importPath.startsWith("./") || importPath.startsWith("../");
}

export function resolveImportPath(
  importPath: string,
  currentFile: string,
  srcPath: string,
): string {
  if (importPath.startsWith("@/")) {
    // Alias import
    return resolve(srcPath, importPath.substring(2));
  }
  if (importPath.startsWith("./") || importPath.startsWith("../")) {
    // Relative import
    return resolve(dirname(currentFile), importPath);
  }

  // External package import
  return importPath;
}

export function extractFeatureName(importPath: string): string | null {
  // Match @/features/{name} or @/entities/{name}
  const match = importPath.match(/^@\/(features|entities)\/([^/]+)/);
  return match ? match[2] : null;
}

export function isPublicApiImport(importPath: string): boolean {
  // Check if import uses public API pattern: @/features/{name} or @/entities/{name}
  return /^@\/(features|entities)\/[^/]+$/.test(importPath);
}

export function getFileName(filePath: string): string {
  return basename(filePath);
}

export function getFileNameWithoutExtension(filePath: string): string {
  const fileName = basename(filePath);
  return fileName.replace(/\.(ts|tsx|js|jsx)$/, "");
}
