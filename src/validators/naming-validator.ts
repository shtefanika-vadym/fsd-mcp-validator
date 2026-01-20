import { BaseValidator } from "./base-validator.js";
import type { Violation } from "../models/violation.js";
import type { ValidationContext } from "../models/validation-context.js";
import { findFiles } from "../utils/file-utils.js";
import { parseFile } from "../analyzers/ast-parser.js";
import {
  isKebabCase,
  isPascalCase,
  hasPrefixInKebabCase,
  hasPrefixInPascalCase,
  isHookFile,
  isComponentFile,
  isTypeFile,
  hasTypeSuffix,
} from "../utils/naming-utils.js";
import { getFileNameWithoutExtension } from "../utils/path-utils.js";
import { basename } from "path";

export class NamingValidator extends BaseValidator {
  constructor(context: ValidationContext) {
    super("naming", context);
  }

  private async checkTypeNaming(file: string): Promise<Violation[]> {
    const violations: Violation[] = [];
    const ast = await parseFile(file);

    for (const exportItem of ast.exports) {
      for (const exported of exportItem.exported) {
        if (!hasTypeSuffix(exported)) {
          violations.push(
            this.createViolation(
              `Type "${exported}" should have suffix "Type" or "Config"`,
              file,
              "warning",
              {
                suggestion: `Add Type or Config suffix`,
                autoFixable: false,
              },
            ),
          );
        }
      }
    }

    return violations;
  }

  async validate(): Promise<Violation[]> {
    if (!this.isEnabled()) {
      return [];
    }

    const violations: Violation[] = [];

    // Validate features
    for (const [, feature] of this.context.features) {
      const files = await findFiles("**/*.{ts,tsx}", feature.path);
      const prefix = feature.config.prefix;

      for (const file of files) {
        const fileName = basename(file);
        const fileNameWithoutExt = getFileNameWithoutExtension(file);

        // Skip index.ts and test files
        if (
          fileName === "index.ts" ||
          fileName.includes(".test.") ||
          fileName.includes(".spec.")
        ) {
          continue;
        }

        // Check file naming convention (kebab-case)
        if (!isKebabCase(fileNameWithoutExt)) {
          violations.push(
            this.createViolation(
              `File name "${fileName}" should use kebab-case`,
              file,
              "warning",
              {
                suggestion: `Rename to kebab-case format`,
                autoFixable: false,
              },
            ),
          );
        }

        // Check feature prefix in file names
        if (
          !hasPrefixInKebabCase(fileNameWithoutExt, prefix) &&
          !fileName.startsWith("use-")
        ) {
          violations.push(
            this.createViolation(
              `File name "${fileName}" should start with feature prefix "${prefix}"`,
              file,
              "warning",
              {
                suggestion: `Rename to include prefix: ${prefix}-${fileNameWithoutExt}`,
                autoFixable: false,
              },
            ),
          );
        }

        // Check component naming
        if (isComponentFile(fileName)) {
          const ast = await parseFile(file);

          for (const component of ast.components) {
            if (!isPascalCase(component.name)) {
              violations.push(
                this.createViolation(
                  `Component name "${component.name}" should use PascalCase`,
                  file,
                  "warning",
                  {
                    suggestion: `Rename component to PascalCase`,
                    autoFixable: false,
                  },
                ),
              );
            }

            if (!hasPrefixInPascalCase(component.name, prefix)) {
              violations.push(
                this.createViolation(
                  `Component name "${component.name}" should start with feature prefix "${prefix}"`,
                  file,
                  "warning",
                  {
                    suggestion: `Rename component to include prefix`,
                    autoFixable: false,
                  },
                ),
              );
            }
          }
        }

        // Check hook naming
        if (isHookFile(fileName)) {
          if (!fileName.startsWith("use-")) {
            violations.push(
              this.createViolation(
                `Hook file "${fileName}" should start with "use-"`,
                file,
                "warning",
                {
                  suggestion: `Rename to use- prefix`,
                  autoFixable: false,
                },
              ),
            );
          }

          const ast = await parseFile(file);

          for (const hook of ast.hooks) {
            if (!hook.name.startsWith("use")) {
              violations.push(
                this.createViolation(
                  `Hook name "${hook.name}" should start with "use"`,
                  file,
                  "warning",
                  {
                    suggestion: `Rename hook to use prefix`,
                    autoFixable: false,
                  },
                ),
              );
            }
          }
        }

        // Check type naming
        if (isTypeFile(fileName)) {
          const typeViolations = await this.checkTypeNaming(file);
          violations.push(...typeViolations);
        }
      }
    }

    // Validate entities
    for (const [, entity] of this.context.entities) {
      const files = await findFiles("**/*.{ts,tsx}", entity.path);
      const prefix = entity.config.prefix;

      for (const file of files) {
        const fileName = basename(file);
        const fileNameWithoutExt = getFileNameWithoutExtension(file);

        // Skip index.ts and test files
        if (
          fileName === "index.ts" ||
          fileName.includes(".test.") ||
          fileName.includes(".spec.")
        ) {
          continue;
        }

        // Check file naming convention (kebab-case)
        if (!isKebabCase(fileNameWithoutExt)) {
          violations.push(
            this.createViolation(
              `File name "${fileName}" should use kebab-case`,
              file,
              "warning",
              {
                suggestion: `Rename to kebab-case format`,
                autoFixable: false,
              },
            ),
          );
        }

        // Check entity prefix in file names
        if (
          !hasPrefixInKebabCase(fileNameWithoutExt, prefix) &&
          !fileName.startsWith("use-")
        ) {
          violations.push(
            this.createViolation(
              `File name "${fileName}" should start with entity prefix "${prefix}"`,
              file,
              "warning",
              {
                suggestion: `Rename to include prefix: ${prefix}-${fileNameWithoutExt}`,
                autoFixable: false,
              },
            ),
          );
        }
      }
    }

    return violations;
  }
}
