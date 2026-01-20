import type { Feature } from "./feature.js";
import type { Entity } from "./entity.js";

export type ValidationContext = {
  projectRoot: string;
  srcPath: string;
  features: Map<string, Feature>;
  entities: Map<string, Entity>;
  config: ProjectConfig;
};

export type ProjectConfig = {
  projectRoot: string;
  srcPath: string;
  validators: Record<string, ValidatorConfig>;
  requiredFolders: string[];
  recommendedFolders: string[];
  optionalFolders: string[];
};

export type ValidatorConfig = {
  enabled: boolean;
  severity: "error" | "warning";
};
