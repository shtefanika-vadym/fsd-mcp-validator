import { existsSync, mkdirSync, writeFileSync } from "fs";
import { join, basename } from "path";
import { analyzeImports } from "../analyzers/import-analyzer.js";
import { findFiles } from "../utils/file-utils.js";

export type ResolveCircularDepResult = {
  success: boolean;
  message: string;
  strategy: "extract_shared" | "event_bus" | "analyze_only";
  sharedEntityPath?: string;
  filesCreated: string[];
  filesModified: string[];
  suggestions: string[];
  errors?: string[];
};

/**
 * Analyzes and optionally resolves circular dependencies between slices
 *
 * Strategies:
 * 1. extract_shared: Move shared logic to a new entity or shared module
 * 2. event_bus: Suggest event-driven communication (returns plan, doesn't implement)
 * 3. analyze_only: Just analyze and provide recommendations
 */
export async function resolveCircularDependency(
  slicePathA: string,
  slicePathB: string,
  strategy: "extract_shared" | "event_bus" | "analyze_only",
  projectRoot: string,
): Promise<ResolveCircularDepResult> {
  const errors: string[] = [];
  const filesCreated: string[] = [];
  const suggestions: string[] = [];

  try {
    // Validate paths
    if (!existsSync(slicePathA) || !existsSync(slicePathB)) {
      return {
        success: false,
        message: "One or both slice paths do not exist",
        strategy,
        filesCreated: [],
        filesModified: [],
        suggestions: [],
        errors: ["Invalid paths"],
      };
    }

    // Extract slice names
    const sliceNameA = basename(slicePathA);
    const sliceNameB = basename(slicePathB);

    // Analyze the circular dependency
    const analysis = await analyzeCircularDependency(
      slicePathA,
      slicePathB,
      projectRoot,
    );

    if (!analysis.isCircular) {
      return {
        success: false,
        message: "No circular dependency detected between these slices",
        strategy,
        filesCreated: [],
        filesModified: [],
        suggestions: [
          "No circular dependency found. Check the dependency graph.",
        ],
      };
    }

    // Generate suggestions based on analysis
    suggestions.push(
      `Circular dependency detected: ${sliceNameA} ↔ ${sliceNameB}`,
    );
    suggestions.push(`\nImports from ${sliceNameA} to ${sliceNameB}:`);
    for (const imp of analysis.importsAtoB) {
      suggestions.push(`  - ${imp.file}: imports ${imp.imported.join(", ")}`);
    }
    suggestions.push(`\nImports from ${sliceNameB} to ${sliceNameA}:`);
    for (const imp of analysis.importsBtoA) {
      suggestions.push(`  - ${imp.file}: imports ${imp.imported.join(", ")}`);
    }

    // Execute strategy
    if (strategy === "analyze_only") {
      suggestions.push("\nRecommended approaches:");
      suggestions.push(
        "1. Extract shared logic to a new entity in entities/ layer",
      );
      suggestions.push("2. Move shared types/interfaces to shared/types");
      suggestions.push(
        "3. Use event-driven communication instead of direct imports",
      );
      suggestions.push(
        "4. Reconsider feature boundaries - maybe they should be one feature",
      );

      return {
        success: true,
        message:
          "Analysis complete. See suggestions for resolution strategies.",
        strategy,
        filesCreated: [],
        filesModified: [],
        suggestions,
      };
    }

    if (strategy === "event_bus") {
      suggestions.push("\n=== Event Bus Strategy ===");
      suggestions.push(
        "Replace direct imports with event-driven communication:",
      );
      suggestions.push("\n1. Create event types in shared/types/events.ts:");
      suggestions.push(
        `   export interface ${sliceNameA.charAt(0).toUpperCase() + sliceNameA.slice(1)}Event { ... }`,
      );
      suggestions.push(
        `   export interface ${sliceNameB.charAt(0).toUpperCase() + sliceNameB.slice(1)}Event { ... }`,
      );
      suggestions.push(
        "\n2. Use an event bus library (mitt, EventEmitter, etc.)",
      );
      suggestions.push(
        `   ${sliceNameA} publishes events, ${sliceNameB} subscribes`,
      );
      suggestions.push(
        `   ${sliceNameB} publishes events, ${sliceNameA} subscribes`,
      );
      suggestions.push(
        "\n3. Benefits: Complete decoupling, easier testing, scalable",
      );
      suggestions.push(
        "4. Trade-offs: More complex, harder to trace, async behavior",
      );

      return {
        success: true,
        message:
          "Event bus strategy recommended. See suggestions for implementation plan.",
        strategy,
        filesCreated: [],
        filesModified: [],
        suggestions,
      };
    }

    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    if (strategy === "extract_shared") {
      // Find common imports/dependencies
      const sharedSymbols = findSharedSymbols(analysis);

      if (sharedSymbols.length === 0) {
        suggestions.push("\nNo obvious shared symbols detected.");
        suggestions.push("Manual refactoring required:");
        suggestions.push("1. Review the imports listed above");
        suggestions.push("2. Identify which logic is truly shared");
        suggestions.push("3. Extract that logic to a new entity");

        return {
          success: true,
          message:
            "No automatic extraction possible. Manual refactoring needed.",
          strategy,
          filesCreated: [],
          filesModified: [],
          suggestions,
        };
      }

      // Create a new shared entity
      const entityName = `${sliceNameA}-${sliceNameB}-shared`;
      const entityPath = join(projectRoot, "src", "entities", entityName);

      if (existsSync(entityPath)) {
        return {
          success: false,
          message: `Entity ${entityName} already exists`,
          strategy,
          filesCreated: [],
          filesModified: [],
          suggestions,
          errors: ["Entity already exists"],
        };
      }

      // Create entity structure
      mkdirSync(entityPath, { recursive: true });
      mkdirSync(join(entityPath, "types"), { recursive: true });
      mkdirSync(join(entityPath, "lib"), { recursive: true });

      // Create entity config
      const configPath = join(entityPath, "entity.config.json");
      const config = {
        prefix: entityName,
      };
      writeFileSync(
        configPath,
        JSON.stringify(config, null, 2) + "\n",
        "utf-8",
      );
      filesCreated.push(configPath);

      // Create placeholder types file
      const typesPath = join(entityPath, "types", "index.ts");
      let typesContent =
        "/**\n * Shared types extracted from circular dependency\n";
      typesContent += ` * Between: ${sliceNameA} and ${sliceNameB}\n */\n\n`;
      typesContent += "// TODO: Move shared type definitions here\n";
      for (const symbol of sharedSymbols) {
        typesContent += `// export type ${symbol} = ...\n`;
      }
      writeFileSync(typesPath, typesContent, "utf-8");
      filesCreated.push(typesPath);

      // Create index.ts
      const indexPath = join(entityPath, "index.ts");
      const indexContent = "export * from './types';\n";
      writeFileSync(indexPath, indexContent, "utf-8");
      filesCreated.push(indexPath);

      suggestions.push(`\n=== Extract Shared Strategy ===`);
      suggestions.push(`Created new entity: ${entityName}`);
      suggestions.push(`Path: ${entityPath}`);
      suggestions.push("\nNext steps:");
      suggestions.push("1. Move shared types/interfaces to the new entity");
      suggestions.push("2. Move shared utility functions to the new entity");
      suggestions.push(
        `3. Update imports in ${sliceNameA} to use @/entities/${entityName}`,
      );
      suggestions.push(
        `4. Update imports in ${sliceNameB} to use @/entities/${entityName}`,
      );
      suggestions.push("5. Remove direct imports between the two features");
      suggestions.push("\nShared symbols identified:");
      for (const symbol of sharedSymbols) {
        suggestions.push(`  - ${symbol}`);
      }

      return {
        success: true,
        message: `Created shared entity: ${entityName}`,
        strategy,
        sharedEntityPath: entityPath,
        filesCreated,
        filesModified: [],
        suggestions,
      };
    }

    return {
      success: false,
      message: "Invalid strategy",
      strategy,
      filesCreated: [],
      filesModified: [],
      suggestions: [],
      errors: ["Invalid strategy"],
    };
  } catch (error) {
    return {
      success: false,
      message: `Failed to resolve circular dependency: ${error}`,
      strategy,
      filesCreated: [],
      filesModified: [],
      suggestions: [],
      errors: [...errors, String(error)],
    };
  }
}

interface CircularDependencyAnalysis {
  isCircular: boolean;
  importsAtoB: Array<{ file: string; imported: string[] }>;
  importsBtoA: Array<{ file: string; imported: string[] }>;
}

async function analyzeCircularDependency(
  slicePathA: string,
  slicePathB: string,
  projectRoot: string,
): Promise<CircularDependencyAnalysis> {
  const importsAtoB: Array<{ file: string; imported: string[] }> = [];
  const importsBtoA: Array<{ file: string; imported: string[] }> = [];

  const sliceNameA = basename(slicePathA);
  const sliceNameB = basename(slicePathB);

  // Analyze imports from A to B
  const filesA = await findFiles("**/*.{ts,tsx}", slicePathA);
  for (const file of filesA) {
    const analysis = await analyzeImports(file, join(projectRoot, "src"));
    const importsToB = analysis.imports.filter((imp) =>
      imp.importPath.includes(`/${sliceNameB}`),
    );

    if (importsToB.length > 0) {
      const imported = importsToB.flatMap((imp) => imp.imported);
      importsAtoB.push({ file, imported });
    }
  }

  // Analyze imports from B to A
  const filesB = await findFiles("**/*.{ts,tsx}", slicePathB);
  for (const file of filesB) {
    const analysis = await analyzeImports(file, join(projectRoot, "src"));
    const importsToA = analysis.imports.filter((imp) =>
      imp.importPath.includes(`/${sliceNameA}`),
    );

    if (importsToA.length > 0) {
      const imported = importsToA.flatMap((imp) => imp.imported);
      importsBtoA.push({ file, imported });
    }
  }

  const isCircular = importsAtoB.length > 0 && importsBtoA.length > 0;

  return {
    isCircular,
    importsAtoB,
    importsBtoA,
  };
}

function findSharedSymbols(analysis: CircularDependencyAnalysis): string[] {
  const symbolsFromA = new Set(
    analysis.importsAtoB.flatMap((imp) => imp.imported),
  );
  const symbolsFromB = new Set(
    analysis.importsBtoA.flatMap((imp) => imp.imported),
  );

  // Find symbols that appear in both directions (likely candidates for extraction)
  const shared: string[] = [];
  for (const symbol of symbolsFromA) {
    if (symbolsFromB.has(symbol)) {
      shared.push(symbol);
    }
  }

  return shared;
}
