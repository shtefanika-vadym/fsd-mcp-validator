import { findFiles, fileExists } from "../utils/file-utils.js";
import {
  loadFeatureConfig,
  loadEntityConfig,
  loadPublicApi,
} from "../utils/config-loader.js";
import type { Feature } from "../models/feature.js";
import type { Entity } from "../models/entity.js";
import { basename, join } from "path";

export type SliceAnalysis = {
  features: Map<string, Feature>;
  entities: Map<string, Entity>;
};

export async function analyzeProject(srcPath: string): Promise<SliceAnalysis> {
  const features = new Map<string, Feature>();
  const entities = new Map<string, Entity>();

  // Find all feature directories
  const featureDirs = await findFiles("features/*/", srcPath);
  for (const featureDir of featureDirs) {
    const name = basename(featureDir);
    const config = await loadFeatureConfig(featureDir);

    if (config) {
      const publicApi = await loadPublicApi(featureDir);
      const hasUsageDoc = await fileExists(
        join(featureDir, "cross-feature-usage.md"),
      );

      features.set(name, {
        name,
        type: "feature",
        path: featureDir,
        config,
        publicApi,
        hasUsageDoc,
      });
    }
  }

  // Find all entity directories
  const entityDirs = await findFiles("entities/*/", srcPath);
  for (const entityDir of entityDirs) {
    const name = basename(entityDir);
    const config = await loadEntityConfig(entityDir);

    if (config) {
      const publicApi = await loadPublicApi(entityDir);

      entities.set(name, {
        name,
        path: entityDir,
        config,
        publicApi,
      });
    }
  }

  return { features, entities };
}

export async function getSliceStructure(slicePath: string): Promise<{
  hasIndex: boolean;
  folders: string[];
  files: string[];
}> {
  const hasIndex = await fileExists(join(slicePath, "index.ts"));
  const allFiles = await findFiles("**/*", slicePath);

  const folders = new Set<string>();
  const files: string[] = [];

  for (const file of allFiles) {
    const relativePath = file.replace(slicePath + "/", "");
    const parts = relativePath.split("/");

    if (parts.length > 1) {
      folders.add(parts[0]);
    } else {
      files.push(relativePath);
    }
  }

  return {
    hasIndex,
    folders: Array.from(folders),
    files,
  };
}
