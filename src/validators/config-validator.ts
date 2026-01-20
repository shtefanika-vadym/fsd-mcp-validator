import { BaseValidator } from "./base-validator.js";
import type { Violation } from "../models/violation.js";
import type { ValidationContext } from "../models/validation-context.js";
import { loadFeatureConfig, loadEntityConfig } from "../utils/config-loader.js";
import { fileExists } from "../utils/file-utils.js";
import { join } from "path";

export class ConfigValidator extends BaseValidator {
  constructor(context: ValidationContext) {
    super("config", context);
  }

  async validate(): Promise<Violation[]> {
    if (!this.isEnabled()) {
      return [];
    }

    const violations: Violation[] = [];
    const usedPrefixes = new Set<string>();

    // Validate feature configs
    for (const [featureName, feature] of this.context.features) {
      const configPath = join(feature.path, "feature.config.json");
      const hasConfig = await fileExists(configPath);

      if (!hasConfig) {
        violations.push(
          this.createViolation(
            `Feature "${featureName}" is missing feature.config.json`,
            feature.path,
            undefined,
            {
              suggestion: `Create feature.config.json with required "prefix" field`,
              autoFixable: false,
            },
          ),
        );
        continue;
      }

      const config = await loadFeatureConfig(feature.path);

      if (!config) {
        violations.push(
          this.createViolation(
            `Feature "${featureName}" has invalid feature.config.json`,
            configPath,
            undefined,
            {
              suggestion: `Ensure the config file is valid JSON`,
              autoFixable: false,
            },
          ),
        );
        continue;
      }

      // Check required fields
      if (!config.prefix) {
        violations.push(
          this.createViolation(
            `Feature "${featureName}" config is missing required "prefix" field`,
            configPath,
            undefined,
            {
              suggestion: `Add "prefix" field to feature.config.json`,
              autoFixable: false,
            },
          ),
        );
      } else {
        // Check for duplicate prefixes
        if (usedPrefixes.has(config.prefix)) {
          violations.push(
            this.createViolation(
              `Feature "${featureName}" uses duplicate prefix "${config.prefix}"`,
              configPath,
              undefined,
              {
                suggestion: `Use a unique prefix for this feature`,
                autoFixable: false,
              },
            ),
          );
        }
        usedPrefixes.add(config.prefix);
      }

      // Validate isCrossFeature field
      if (
        config.isCrossFeature !== undefined &&
        typeof config.isCrossFeature !== "boolean"
      ) {
        violations.push(
          this.createViolation(
            `Feature "${featureName}" has invalid "isCrossFeature" field. Must be boolean.`,
            configPath,
            undefined,
            {
              suggestion: `Set "isCrossFeature" to true or false, or remove the field`,
              autoFixable: false,
            },
          ),
        );
      }
    }

    // Validate entity configs
    for (const [entityName, entity] of this.context.entities) {
      const configPath = join(entity.path, "entity.config.json");
      const hasConfig = await fileExists(configPath);

      if (!hasConfig) {
        violations.push(
          this.createViolation(
            `Entity "${entityName}" is missing entity.config.json`,
            entity.path,
            undefined,
            {
              suggestion: `Create entity.config.json with required "prefix" field`,
              autoFixable: false,
            },
          ),
        );
        continue;
      }

      const config = await loadEntityConfig(entity.path);

      if (!config) {
        violations.push(
          this.createViolation(
            `Entity "${entityName}" has invalid entity.config.json`,
            configPath,
            undefined,
            {
              suggestion: `Ensure the config file is valid JSON`,
              autoFixable: false,
            },
          ),
        );
        continue;
      }

      // Check required fields
      if (!config.prefix) {
        violations.push(
          this.createViolation(
            `Entity "${entityName}" config is missing required "prefix" field`,
            configPath,
            undefined,
            {
              suggestion: `Add "prefix" field to entity.config.json`,
              autoFixable: false,
            },
          ),
        );
      } else {
        // Check for duplicate prefixes
        if (usedPrefixes.has(config.prefix)) {
          violations.push(
            this.createViolation(
              `Entity "${entityName}" uses duplicate prefix "${config.prefix}"`,
              configPath,
              undefined,
              {
                suggestion: `Use a unique prefix for this entity`,
                autoFixable: false,
              },
            ),
          );
        }
        usedPrefixes.add(config.prefix);
      }
    }

    return violations;
  }
}
