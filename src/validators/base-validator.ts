import type { Violation, ViolationSeverity } from "../models/violation.js";
import { createViolation } from "../models/violation.js";
import type { ValidationContext } from "../models/validation-context.js";

export abstract class BaseValidator {
  protected name: string;
  protected context: ValidationContext;

  constructor(name: string, context: ValidationContext) {
    this.name = name;
    this.context = context;
  }

  abstract validate(): Promise<Violation[]>;

  protected createViolation(
    message: string,
    filePath: string,
    severity?: ViolationSeverity,
    options?: {
      line?: number;
      column?: number;
      suggestion?: string;
      autoFixable?: boolean;
    },
  ): Violation {
    const validatorConfig = this.context.config.validators[this.name];
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    const finalSeverity = severity || validatorConfig?.severity || "error";

    return createViolation(
      this.name,
      finalSeverity,
      message,
      filePath,
      options,
    );
  }

  protected isEnabled(): boolean {
    const validatorConfig = this.context.config.validators[this.name];
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    return validatorConfig?.enabled ?? true;
  }
}
