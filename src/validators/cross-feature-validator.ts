import { BaseValidator } from "./base-validator.js";
import type { Violation } from "../models/violation.js";
import type { ValidationContext } from "../models/validation-context.js";
import { analyzeImports } from "../analyzers/import-analyzer.js";
import { findFiles } from "../utils/file-utils.js";

export class CrossFeatureValidator extends BaseValidator {
  constructor(context: ValidationContext) {
    super("cross-feature", context);
  }

  private checkCrossFeatureImport(
    imp: { isCrossFeature: boolean; importPath: string },
    featureName: string,
    file: string,
  ): Violation | null {
    if (!imp.isCrossFeature) {
      return null;
    }

    const targetFeatureName = imp.importPath.match(/@\/features\/([^/]+)/)?.[1];
    if (!targetFeatureName) {
      return null;
    }

    const targetFeature = this.context.features.get(targetFeatureName);
    if (!targetFeature || targetFeature.config.isCrossFeature) {
      return null;
    }

    return this.createViolation(
      `Feature "${featureName}" imports from non-cross-feature "${targetFeatureName}". ` +
        `Only features with "isCrossFeature: true" can be imported by other features.`,
      file,
      undefined,
      {
        suggestion: `Either set "isCrossFeature: true" in ${targetFeatureName}/feature.config.json or refactor to avoid the dependency`,
        autoFixable: false,
      },
    );
  }

  async validate(): Promise<Violation[]> {
    if (!this.isEnabled()) {
      return [];
    }

    const violations: Violation[] = [];
    const srcPath = this.context.srcPath;

    // Check cross-feature imports
    for (const [featureName, feature] of this.context.features) {
      const files = await findFiles("**/*.{ts,tsx}", feature.path);

      for (const file of files) {
        const analysis = await analyzeImports(file, srcPath);

        for (const imp of analysis.imports) {
          const violation = this.checkCrossFeatureImport(
            imp,
            featureName,
            file,
          );
          if (violation) {
            violations.push(violation);
          }
        }
      }
    }

    // Check cross-feature documentation
    for (const [featureName, feature] of this.context.features) {
      if (feature.config.isCrossFeature && !feature.hasUsageDoc) {
        violations.push(
          this.createViolation(
            `Cross-feature "${featureName}" is missing "cross-feature-usage.md" documentation`,
            feature.path,
            undefined,
            {
              suggestion: `Create cross-feature-usage.md to document how other features should use this cross-feature`,
              autoFixable: false,
            },
          ),
        );
      }
    }

    return violations;
  }
}
