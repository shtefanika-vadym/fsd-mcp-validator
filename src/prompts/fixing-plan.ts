import type { ValidationContext } from "../models/validation-context.js";
import type { Violation } from "../models/violation.js";

/**
 * Generates a prompt that guides the LLM on how to fix FSD violations
 *
 * This prompt is used after the analysis phase to create an actionable fixing plan.
 */
export async function getFixingPlanPrompt(
  context: ValidationContext,
  violations: Violation[],
  analysisReport: string,
) {
  const errors = violations.filter((v) => v.severity === "error");
  const warnings = violations.filter((v) => v.severity === "warning");

  // Categorize violations by type and fixability
  const fixableByPublicApi = violations.filter(
    (v) =>
      v.validator === "PublicApiValidator" ||
      v.validator === "StructureValidator",
  );
  const fixableByRename = violations.filter(
    (v) => v.validator === "NamingValidator" && v.autoFixable,
  );
  const fixableByMove = violations.filter(
    (v) => v.validator === "LayerValidator",
  );
  const circularDepViolations = violations.filter((v) =>
    v.message.toLowerCase().includes("circular"),
  );

  const prompt = `# FSD Architecture Refactoring Agent

You are an expert at refactoring codebases to follow Feature-Sliced Design (FSD) architecture principles.

## Current Situation

${analysisReport}

## Your Goal

Improve the FSD Compliance Score by fixing violations systematically.

## Available Tools

You have access to the following MCP tools for atomic refactoring operations:

### 1. fsd_fix_public_api
**Purpose:** Creates or updates the index.ts file for a slice with proper re-exports.

**When to use:**
- Missing index.ts files
- Incomplete public API exports
- StructureValidator violations

**Example:**
\`\`\`json
{
  "slicePath": "/path/to/src/features/auth"
}
\`\`\`

### 2. fsd_move_slice
**Purpose:** Moves a slice and updates all import paths across the project.

**When to use:**
- LayerValidator violations (feature in wrong layer)
- Renaming slices for better organization
- Moving features to entities or vice versa

**Example:**
\`\`\`json
{
  "sourcePath": "/path/to/src/features/old-name",
  "destinationPath": "/path/to/src/entities/new-name",
  "projectRoot": "/path/to/project"
}
\`\`\`

### 3. fsd_resolve_circular_dep
**Purpose:** Analyzes and helps resolve circular dependencies.

**Strategies:**
- \`analyze_only\`: Just analyze and provide recommendations
- \`extract_shared\`: Create a new entity with shared code
- \`event_bus\`: Suggest event-driven communication pattern

**When to use:**
- Circular dependency violations
- Complex feature interdependencies

**Example:**
\`\`\`json
{
  "slicePathA": "/path/to/src/features/cart",
  "slicePathB": "/path/to/src/features/checkout",
  "strategy": "extract_shared",
  "projectRoot": "/path/to/project"
}
\`\`\`

## Fixing Strategy: Low-Hanging Fruit First

### Priority 1: Public API Fixes (Easy Wins)
${
  fixableByPublicApi.length > 0
    ? `
**Count:** ${fixableByPublicApi.length} violations

These are the easiest to fix automatically:
${fixableByPublicApi
  .slice(0, 5)
  .map(
    (v, i) => `
${i + 1}. ${v.message}
   - File: ${v.filePath}
   ${v.suggestion ? `- Fix: ${v.suggestion}` : ""}
`,
  )
  .join("\n")}

**Action:** Use \`fsd_fix_public_api\` tool to generate/update index.ts files.
`
    : "**No Public API violations found.** ✅\n"
}

### Priority 2: Naming Convention Fixes (Medium Effort)
${
  fixableByRename.length > 0
    ? `
**Count:** ${fixableByRename.length} violations

These require renaming files/exports:
${fixableByRename
  .slice(0, 5)
  .map(
    (v, i) => `
${i + 1}. ${v.message}
   - File: ${v.filePath}
   ${v.fixMetadata?.newValue ? `- Rename to: ${v.fixMetadata.newValue}` : ""}
`,
  )
  .join("\n")}

**Action:** Manually rename files or write a script using file system operations.
`
    : "**No Naming violations found.** ✅\n"
}

### Priority 3: Layer Violations (Requires Analysis)
${
  fixableByMove.length > 0
    ? `
**Count:** ${fixableByMove.length} violations

These indicate components in wrong layers:
${fixableByMove
  .slice(0, 5)
  .map(
    (v, i) => `
${i + 1}. ${v.message}
   - File: ${v.filePath}
   ${v.suggestion ? `- Suggestion: ${v.suggestion}` : ""}
`,
  )
  .join("\n")}

**Action:** Analyze each case. Use \`fsd_move_slice\` if entire slice is misplaced.
`
    : "**No Layer violations found.** ✅\n"
}

### Priority 4: Circular Dependencies (Complex - Analyze First)
${
  circularDepViolations.length > 0
    ? `
**Count:** ${circularDepViolations.length} circular dependency cycles detected

⚠️ **DO NOT attempt automatic fixes for circular dependencies yet.**

**Action:**
1. Use \`fsd_resolve_circular_dep\` with \`analyze_only\` strategy first
2. Review the analysis and recommendations
3. Discuss with the developer before making changes
4. If approved, use \`extract_shared\` or \`event_bus\` strategy
`
    : "**No Circular dependencies found.** ✅\n"
}

## Your Task

**Step 1: Prioritize**
Review the violations above and identify the batch of fixes that will have the highest impact with lowest risk.

**Step 2: Propose a Plan**
Create a specific, actionable plan:
- Which violations you'll fix first
- Which tools you'll use
- Expected outcome (how much will compliance improve?)

**Step 3: Execute (After Approval)**
Once the plan is approved, execute the fixes one batch at a time.

**Step 4: Verify**
After each batch, request a new analysis to confirm improvements.

## Important Rules

1. **DO NOT** fix circular dependencies without explicit approval
2. **DO** start with PublicApiValidator and StructureValidator violations (safest)
3. **DO** fix violations in small batches (5-10 at a time)
4. **DO** verify after each batch before proceeding
5. **DO NOT** make breaking changes without discussing trade-offs

## Current Violations Summary

- 🔴 **Errors:** ${errors.length} (must fix)
- 🟡 **Warnings:** ${warnings.length} (should fix)

**By Validator:**
${Object.entries(
  violations.reduce(
    (acc, v) => {
      acc[v.validator] = (acc[v.validator] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>,
  ),
)
  .sort((a, b) => b[1] - a[1])
  .map(([validator, count]) => `- ${validator}: ${count}`)
  .join("\n")}

## Next Steps

Please propose your first batch of fixes. Focus on:
1. What you'll fix
2. Why you chose these violations
3. Which tools you'll use
4. Expected improvement in compliance score

Remember: **Start small, verify often, and prioritize safety over speed.**
`;

  return {
    messages: [
      {
        role: "user" as const,
        content: {
          type: "text" as const,
          text: prompt,
        },
      },
    ],
  };
}

/**
 * Generates a summary prompt after fixes are applied
 */
export function getFixingSummaryPrompt(
  beforeScore: number,
  afterScore: number,
  fixesApplied: string[],
): string {
  const improvement = afterScore - beforeScore;
  const improvementPercent = (
    (improvement / (100 - beforeScore)) *
    100
  ).toFixed(1);

  let summary = `# Fixing Summary\n\n`;
  summary += `## Score Improvement\n\n`;
  summary += `- **Before:** ${beforeScore.toFixed(1)}%\n`;
  summary += `- **After:** ${afterScore.toFixed(1)}%\n`;
  summary += `- **Improvement:** +${improvement.toFixed(1)}% (${improvementPercent}% of remaining gap)\n\n`;

  summary += `## Fixes Applied\n\n`;
  for (let i = 0; i < fixesApplied.length; i++) {
    summary += `${i + 1}. ${fixesApplied[i]}\n`;
  }

  summary += `\n## Next Steps\n\n`;
  if (afterScore >= 90) {
    summary += `🎉 **Excellent!** The codebase now has ${afterScore.toFixed(1)}% compliance.\n\n`;
    summary += `Remaining work:\n`;
    summary += `- Review and test the automated fixes\n`;
    summary += `- Address any remaining warnings\n`;
    summary += `- Document the architecture decisions\n`;
  } else if (afterScore >= 70) {
    summary += `👍 **Good progress!** Compliance improved to ${afterScore.toFixed(1)}%.\n\n`;
    summary += `Continue with:\n`;
    summary += `- Next batch of low-hanging fruit\n`;
    summary += `- More complex layer violations\n`;
    summary += `- Planning for circular dependency resolution\n`;
  } else {
    summary += `📈 **Keep going!** We're at ${afterScore.toFixed(1)}% compliance.\n\n`;
    summary += `Focus on:\n`;
    summary += `- Critical errors first\n`;
    summary += `- Public API and structure violations\n`;
    summary += `- Building momentum with quick wins\n`;
  }

  return summary;
}
