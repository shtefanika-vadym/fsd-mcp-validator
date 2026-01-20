import { BaseValidator } from "./base-validator.js";
import type { Violation } from "../models/violation.js";
import type { ValidationContext } from "../models/validation-context.js";
import { analyzeImports } from "../analyzers/import-analyzer.js";
import { findFiles } from "../utils/file-utils.js";
import { canLayerImportFrom } from "../models/layer.js";

export class LayerValidator extends BaseValidator {
  constructor(context: ValidationContext) {
    super("layer-hierarchy", context);
  }

  async validate(): Promise<Violation[]> {
    if (!this.isEnabled()) {
      return [];
    }

    const violations: Violation[] = [];
    const srcPath = this.context.srcPath;

    // Find all TypeScript files
    const files = await findFiles("**/*.{ts,tsx}", srcPath);

    for (const file of files) {
      const analysis = await analyzeImports(file, srcPath);

      if (!analysis.sourceLayer) {
        continue;
      }

      for (const imp of analysis.imports) {
        if (!imp.targetLayer) {
          continue;
        }

        // Check if import violates layer hierarchy
        if (!canLayerImportFrom(analysis.sourceLayer, imp.targetLayer)) {
          const violation = this.createViolation(
            `Layer "${analysis.sourceLayer}" cannot import from higher layer "${imp.targetLayer}". ` +
              `Layer hierarchy: app > pages > widgets > features > entities > shared`,
            file,
            undefined,
            {
              suggestion: `Move the imported module to a lower layer or refactor to avoid this dependency`,
              autoFixable: false,
            },
          );
          violations.push(violation);
        }
      }
    }

    return violations;
  }
}
