import { parse } from "@typescript-eslint/typescript-estree";
import type { TSESTree } from "@typescript-eslint/typescript-estree";
import { readFileContent } from "../utils/file-utils.js";

export type ImportStatement = {
  source: string;
  imported: string[];
  isTypeImport: boolean;
};

export type ExportStatement = {
  exported: string[];
  source?: string;
};

export type ComponentInfo = {
  name: string;
  isExported: boolean;
};

export type HookInfo = {
  name: string;
  isExported: boolean;
};

export type ASTAnalysis = {
  imports: ImportStatement[];
  exports: ExportStatement[];
  components: ComponentInfo[];
  hooks: HookInfo[];
  fileType: "component" | "hook" | "type" | "util" | "unknown";
};

function extractExportedNamesFromDeclaration(
  declaration: TSESTree.ExportNamedDeclaration["declaration"],
): string[] {
  const exported: string[] = [];

  if (!declaration) {
    return exported;
  }

  if (declaration.type === "FunctionDeclaration") {
    if (declaration.id) {
      exported.push(declaration.id.name);
    }
  } else if (declaration.type === "VariableDeclaration") {
    for (const declarator of declaration.declarations) {
      if (declarator.id.type === "Identifier") {
        exported.push(declarator.id.name);
      }
    }
  }

  return exported;
}

function extractExportedNamesFromSpecifiers(
  specifiers: TSESTree.ExportNamedDeclaration["specifiers"],
): string[] {
  const exported: string[] = [];

  for (const specifier of specifiers) {
    const exportedName =
      specifier.exported.type === "Identifier"
        ? specifier.exported.name
        : specifier.exported.value;
    exported.push(exportedName);
  }

  return exported;
}

export async function parseFile(filePath: string): Promise<ASTAnalysis> {
  try {
    const content = await readFileContent(filePath);
    const ast = parse(content, {
      jsx: true,
      loc: true,
      range: true,
    });

    const analysis: ASTAnalysis = {
      imports: [],
      exports: [],
      components: [],
      hooks: [],
      fileType: "unknown",
    };

    // Extract imports
    for (const node of ast.body) {
      if (node.type === "ImportDeclaration") {
        const importStatement: ImportStatement = {
          source: node.source.value as string,
          imported: [],
          isTypeImport: node.importKind === "type",
        };

        for (const specifier of node.specifiers) {
          if (specifier.type === "ImportSpecifier") {
            const importedName =
              specifier.imported.type === "Identifier"
                ? specifier.imported.name
                : specifier.imported.value;
            importStatement.imported.push(importedName);
          } else if (specifier.type === "ImportDefaultSpecifier") {
            importStatement.imported.push("default");
          }
        }

        analysis.imports.push(importStatement);
      }

      // Extract exports
      if (node.type === "ExportNamedDeclaration") {
        const exportStatement: ExportStatement = {
          exported: [],
          source: node.source?.value as string | undefined,
        };

        if (node.declaration) {
          const exported = extractExportedNamesFromDeclaration(
            node.declaration,
          );
          exportStatement.exported.push(...exported);
        }

        // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
        if (node.specifiers) {
          const exported = extractExportedNamesFromSpecifiers(node.specifiers);
          exportStatement.exported.push(...exported);
        }

        analysis.exports.push(exportStatement);
      }

      // Extract components (function/arrow functions that return JSX)
      if (node.type === "ExportNamedDeclaration" && node.declaration) {
        if (
          node.declaration.type === "FunctionDeclaration" &&
          node.declaration.id
        ) {
          const name = node.declaration.id.name;
          if (/^[A-Z]/.test(name)) {
            analysis.components.push({ name, isExported: true });
          }
        }
      }

      // Extract hooks (functions starting with 'use')
      if (node.type === "ExportNamedDeclaration" && node.declaration) {
        if (
          node.declaration.type === "FunctionDeclaration" &&
          node.declaration.id
        ) {
          const name = node.declaration.id.name;
          if (name.startsWith("use")) {
            analysis.hooks.push({ name, isExported: true });
          }
        }
      }
    }

    // Determine file type
    if (analysis.components.length > 0) {
      analysis.fileType = "component";
    } else if (analysis.hooks.length > 0) {
      analysis.fileType = "hook";
    } else if (filePath.includes("/types/")) {
      analysis.fileType = "type";
    } else if (filePath.includes("/utils/")) {
      analysis.fileType = "util";
    }

    return analysis;
  } catch (error) {
    console.error(`Failed to parse file ${filePath}: ${error}`);
    return {
      imports: [],
      exports: [],
      components: [],
      hooks: [],
      fileType: "unknown",
    };
  }
}
