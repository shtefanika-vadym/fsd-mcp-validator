import { nanoid } from "nanoid";

export type ViolationSeverity = "error" | "warning";

export type FixType =
  | "rename-file"
  | "rename-export"
  | "fix-import-path"
  | "add-export"
  | "create-config"
  | "create-index";

export type CodeExample = {
  actual: string; // Current problematic code
  expected: string[]; // Multiple fix options
  context?: string; // Surrounding code for context
  lineStart?: number;
  lineEnd?: number;
};

export type FixMetadata = {
  type: FixType;
  oldValue?: string;
  newValue?: string;
  exportName?: string;
  targetPath?: string;
  data?: Record<string, unknown>;
};

export type Violation = {
  id: string;
  validator: string;
  severity: ViolationSeverity;
  message: string;
  filePath: string;
  line?: number;
  column?: number;
  suggestion?: string;
  autoFixable?: boolean;
  fixMetadata?: FixMetadata;
  codeExample?: CodeExample;
};

export function createViolation(
  validator: string,
  severity: ViolationSeverity,
  message: string,
  filePath: string,
  options?: {
    line?: number;
    column?: number;
    suggestion?: string;
    autoFixable?: boolean;
    fixMetadata?: FixMetadata;
    codeExample?: CodeExample;
  },
): Violation {
  return {
    id: nanoid(),
    validator,
    severity,
    message,
    filePath,
    ...options,
  };
}
