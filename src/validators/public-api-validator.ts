import { BaseValidator } from "./base-validator.js";
import type { Violation } from "../models/violation.js";
import type { ValidationContext } from "../models/validation-context.js";
import { analyzeImports } from "../analyzers/import-analyzer.js";
import { findFiles, fileExists } from "../utils/file-utils.js";
import { join } from "path";

export class PublicApiValidator extends BaseValidator {
  constructor(context: ValidationContext) {
    super("public-api", context);
  }

  async validate(): Promise<Violation[]> {
    if (!this.isEnabled()) {
      return [];
    }

    const violations: Violation[] = [];
    const srcPath = this.context.srcPath;

    // Check that features/entities have index.ts
    for (const [featureName, feature] of this.context.features) {
      const indexPath = join(feature.path, "index.ts");
      const hasIndex = await fileExists(indexPath);

      if (!hasIndex) {
        violations.push(
          this.createViolation(
            `Feature "${featureName}" is missing public API file (index.ts)`,
            feature.path,
            undefined,
            {
              suggestion: `Create index.ts to export public components, hooks, and types`,
              autoFixable: false,
            },
          ),
        );
      }
    }

    for (const [entityName, entity] of this.context.entities) {
      const indexPath = join(entity.path, "index.ts");
      const hasIndex = await fileExists(indexPath);

      if (!hasIndex) {
        violations.push(
          this.createViolation(
            `Entity "${entityName}" is missing public API file (index.ts)`,
            entity.path,
            undefined,
            {
              suggestion: `Create index.ts to export public components, hooks, and types`,
              autoFixable: false,
            },
          ),
        );
      }
    }

    // Check imports use public API
    const allFiles = await findFiles("**/*.{ts,tsx}", srcPath);

    for (const file of allFiles) {
      const analysis = await analyzeImports(file, srcPath);

      for (const imp of analysis.imports) {
        // Check if it's importing from features/entities
        const match = imp.importPath.match(
          /^@\/(features|entities)\/([^/]+)(\/.*)?$/,
        );

        if (match) {
          const [, sliceType, sliceName, deepPath] = match;

          // If there's a deep path, it's not using public API
          if (deepPath) {
            // Allow internal imports within the same slice
            const isInternalToSameSlice = file.includes(
              `/${sliceType}/${sliceName}/`,
            );

            if (!isInternalToSameSlice) {
              violations.push(
                this.createViolation(
                  `Import from "${sliceType}/${sliceName}" bypasses public API. ` +
                    `Use "@/${sliceType}/${sliceName}" instead of deep imports.`,
                  file,
                  undefined,
                  {
                    suggestion: `Change import to: @/${sliceType}/${sliceName}`,
                    autoFixable: false,
                  },
                ),
              );
            }
          }
        }
      }
    }

    return violations;
  }
}
