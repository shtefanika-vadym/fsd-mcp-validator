import { BaseValidator } from "./base-validator.js";
import type { Violation } from "../models/violation.js";
import type { ValidationContext } from "../models/validation-context.js";
import { getSliceStructure } from "../analyzers/file-analyzer.js";

export class StructureValidator extends BaseValidator {
  constructor(context: ValidationContext) {
    super("structure", context);
  }

  async validate(): Promise<Violation[]> {
    if (!this.isEnabled()) {
      return [];
    }

    const violations: Violation[] = [];

    // Validate feature structure
    for (const [featureName, feature] of this.context.features) {
      const structure = await getSliceStructure(feature.path);

      // Check required folders/files
      if (!structure.hasIndex) {
        violations.push(
          this.createViolation(
            `Feature "${featureName}" is missing required index.ts`,
            feature.path,
            "warning",
            {
              suggestion: `Create index.ts to export public API`,
              autoFixable: false,
            },
          ),
        );
      }

      // Check recommended folders
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      const recommendedFolders = this.context.config.recommendedFolders || [];
      for (const folder of recommendedFolders) {
        if (!structure.folders.includes(folder)) {
          violations.push(
            this.createViolation(
              `Feature "${featureName}" is missing recommended folder "${folder}/"`,
              feature.path,
              "warning",
              {
                suggestion: `Consider adding ${folder}/ folder if you have ${folder} to organize`,
                autoFixable: false,
              },
            ),
          );
        }
      }

      // Check for unknown folders (not in required/recommended/optional)
      const allowedFolders = [
        ...this.context.config.requiredFolders,
        ...this.context.config.recommendedFolders,
        ...this.context.config.optionalFolders,
      ];

      for (const folder of structure.folders) {
        if (!allowedFolders.includes(folder)) {
          violations.push(
            this.createViolation(
              `Feature "${featureName}" has unexpected folder "${folder}/". ` +
                `Allowed folders: ${allowedFolders.join(", ")}`,
              feature.path,
              "warning",
              {
                suggestion: `Move contents to an appropriate folder or update project configuration`,
                autoFixable: false,
              },
            ),
          );
        }
      }

      // Check for misplaced files (files in root directory)
      const rootFiles = structure.files.filter(
        (file) =>
          !file.startsWith(".") &&
          file !== "index.ts" &&
          !file.endsWith(".config.json") &&
          !file.endsWith(".md"),
      );

      if (rootFiles.length > 0) {
        violations.push(
          this.createViolation(
            `Feature "${featureName}" has ${rootFiles.length} file(s) in root directory. ` +
              `Files should be organized in folders (components/, types/, etc.)`,
            feature.path,
            "warning",
            {
              suggestion: `Move files to appropriate folders: ${rootFiles.slice(0, 3).join(", ")}${rootFiles.length > 3 ? "..." : ""}`,
              autoFixable: false,
            },
          ),
        );
      }
    }

    // Validate entity structure
    for (const [entityName, entity] of this.context.entities) {
      const structure = await getSliceStructure(entity.path);

      // Check required folders/files
      if (!structure.hasIndex) {
        violations.push(
          this.createViolation(
            `Entity "${entityName}" is missing required index.ts`,
            entity.path,
            "warning",
            {
              suggestion: `Create index.ts to export public API`,
              autoFixable: false,
            },
          ),
        );
      }

      // Check for misplaced files
      const rootFiles = structure.files.filter(
        (file) =>
          !file.startsWith(".") &&
          file !== "index.ts" &&
          !file.endsWith(".config.json"),
      );

      if (rootFiles.length > 0) {
        violations.push(
          this.createViolation(
            `Entity "${entityName}" has ${rootFiles.length} file(s) in root directory. ` +
              `Files should be organized in folders`,
            entity.path,
            "warning",
            {
              suggestion: `Move files to appropriate folders`,
              autoFixable: false,
            },
          ),
        );
      }
    }

    return violations;
  }
}
