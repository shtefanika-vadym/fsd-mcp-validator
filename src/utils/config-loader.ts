import { readFileContent, fileExists } from "./file-utils.js";
import { join } from "path";
import type { FeatureConfig } from "../models/feature.js";
import type { EntityConfig } from "../models/entity.js";
import type { ProjectConfig } from "../models/validation-context.js";

export async function loadFeatureConfig(
  featurePath: string,
): Promise<FeatureConfig | null> {
  const configPath = join(featurePath, "feature.config.json");

  if (!(await fileExists(configPath))) {
    return null;
  }

  try {
    const content = await readFileContent(configPath);
    return JSON.parse(content) as FeatureConfig;
  } catch (error) {
    throw new Error(
      `Failed to parse feature config at ${configPath}: ${error}`,
    );
  }
}

export async function loadEntityConfig(
  entityPath: string,
): Promise<EntityConfig | null> {
  const configPath = join(entityPath, "entity.config.json");

  if (!(await fileExists(configPath))) {
    return null;
  }

  try {
    const content = await readFileContent(configPath);
    return JSON.parse(content) as EntityConfig;
  } catch (error) {
    throw new Error(`Failed to parse entity config at ${configPath}: ${error}`);
  }
}

export async function loadProjectConfig(
  configPath: string,
): Promise<ProjectConfig> {
  try {
    const content = await readFileContent(configPath);
    return JSON.parse(content) as ProjectConfig;
  } catch (error) {
    throw new Error(`Failed to load project config at ${configPath}: ${error}`);
  }
}

export async function loadPublicApi(slicePath: string): Promise<string[]> {
  const indexPath = join(slicePath, "index.ts");

  if (!(await fileExists(indexPath))) {
    return [];
  }

  try {
    const content = await readFileContent(indexPath);
    const exportRegex = /export\s+(?:{[^}]+}|.*)\s+from\s+['"]([^'"]+)['"]/g;
    const exports: string[] = [];
    let match;

    while ((match = exportRegex.exec(content)) !== null) {
      exports.push(match[1]);
    }

    return exports;
  } catch (error) {
    console.error(`Failed to parse public API at ${indexPath}: ${error}`);
    return [];
  }
}
