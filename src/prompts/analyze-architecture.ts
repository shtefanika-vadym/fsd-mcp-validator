import type { ValidationContext } from "../models/validation-context.js";
import { LayerValidator } from "../validators/layer-validator.js";
import { CrossFeatureValidator } from "../validators/cross-feature-validator.js";
import { PublicApiValidator } from "../validators/public-api-validator.js";
import { NamingValidator } from "../validators/naming-validator.js";
import { StructureValidator } from "../validators/structure-validator.js";
import { ConfigValidator } from "../validators/config-validator.js";
import {
  buildDependencyGraph,
  findCircularDependencies,
} from "../analyzers/dependency-graph.js";
import { detectPatterns } from "../analyzers/pattern-detector.js";
import {
  calculateComplexityMetrics,
  getComplexityAssessment,
} from "../analyzers/complexity-analyzer.js";
import {
  getRelevantRules,
  getCircularDependencyRule,
  formatRulesAsContext,
} from "../utils/fsd-knowledge-base.js";
import {
  MermaidBuilder,
  buildCircularDependencyMermaid,
} from "../utils/mermaid-builder.js";

interface SkillAssessment {
  level: "Junior" | "Middle" | "Senior" | "Architect";
  score: number;
  reasoning: string[];
}

export async function getAnalyzeArchitecturePrompt(context: ValidationContext) {
  const validators = [
    new LayerValidator(context),
    new CrossFeatureValidator(context),
    new PublicApiValidator(context),
    new NamingValidator(context),
    new StructureValidator(context),
    new ConfigValidator(context),
  ];

  const allViolations = [];
  const violationsByValidator = new Map<string, number>();

  for (const validator of validators) {
    const violations = await validator.validate();
    allViolations.push(...violations);

    const validatorName =
      violations[0]?.validator || validator.constructor.name;
    violationsByValidator.set(validatorName, violations.length);
  }

  const errors = allViolations.filter((v) => v.severity === "error");
  const warnings = allViolations.filter((v) => v.severity === "warning");

  // Analyze dependencies
  const graph = await buildDependencyGraph(
    context.features,
    context.entities,
    context.srcPath,
  );
  const circularDeps = findCircularDependencies(graph);

  // Detect architecture patterns
  const patterns = await detectPatterns(context, graph);

  // Calculate complexity metrics
  const complexityMetrics = await calculateComplexityMetrics(context, graph);
  const complexityAssessment = getComplexityAssessment(complexityMetrics);

  // Calculate metrics
  const totalSlices = context.features.size + context.entities.size;
  const totalChecks = totalSlices * 6; // 6 validators
  const complianceScore =
    totalChecks > 0 ? ((totalChecks - errors.length) / totalChecks) * 100 : 100;

  // Cross-feature analysis
  const crossFeatures = Array.from(context.features.values()).filter(
    (f) => f.config.isCrossFeature,
  );
  const featuresWithoutDocs = crossFeatures.filter((f) => !f.hasUsageDoc);
  const crossFeatureUsageRate =
    context.features.size > 0
      ? (crossFeatures.length / context.features.size) * 100
      : 0;

  // Public API quality
  const totalPublicExports =
    Array.from(context.features.values()).reduce(
      (acc, f) => acc + f.publicApi.length,
      0,
    ) +
    Array.from(context.entities.values()).reduce(
      (acc, e) => acc + e.publicApi.length,
      0,
    );
  const avgExportsPerSlice =
    totalSlices > 0 ? totalPublicExports / totalSlices : 0;

  // Naming consistency
  const namingViolations = allViolations.filter(
    (v) => v.validator === "NamingValidator",
  );
  const namingConsistency =
    totalSlices > 0
      ? ((totalSlices - namingViolations.length) / totalSlices) * 100
      : 100;

  // Structure quality
  const structureViolations = allViolations.filter(
    (v) => v.validator === "StructureValidator",
  );
  const structureQuality =
    totalSlices > 0
      ? ((totalSlices - structureViolations.length) / totalSlices) * 100
      : 100;

  // Layer violations
  const layerViolations = allViolations.filter(
    (v) => v.validator === "LayerValidator",
  );
  const layerCompliance =
    totalChecks > 0
      ? ((totalChecks - layerViolations.length) / totalChecks) * 100
      : 100;

  // Developer skill assessment
  const skillAssessment = assessDeveloperSkill({
    complianceScore,
    errors: errors.length,
    warnings: warnings.length,
    circularDeps: circularDeps.length,
    crossFeatureUsageRate,
    namingConsistency,
    structureQuality,
    layerCompliance,
    totalSlices,
    avgExportsPerSlice,
    hasDocumentation: featuresWithoutDocs.length < crossFeatures.length,
  });

  // Build enhanced report
  let report = `# 🏗️ FSD Architecture Analysis Report\n\n`;
  report += `**Generated:** ${new Date().toLocaleString()}\n`;
  report += `**Project Size:** ${totalSlices} slices (${context.features.size} features, ${context.entities.size} entities)\n\n`;

  report += `---\n\n`;

  // Developer Skill Assessment
  report += `## 👨‍💻 Developer Skill Level Assessment\n\n`;
  report += `### Overall Level: **${skillAssessment.level}** (Score: ${skillAssessment.score}/100)\n\n`;

  // Add visual score breakdown
  report += `**Score Breakdown:**\n\n`;
  report += "```\n";
  report += `Compliance:          ${getProgressBar(complianceScore)} ${complianceScore.toFixed(0)}%\n`;
  report += `Layer Hierarchy:     ${getProgressBar(layerCompliance)} ${layerCompliance.toFixed(0)}%\n`;
  report += `Naming:              ${getProgressBar(namingConsistency)} ${namingConsistency.toFixed(0)}%\n`;
  report += `Structure:           ${getProgressBar(structureQuality)} ${structureQuality.toFixed(0)}%\n`;
  report += "```\n\n";

  report += `**Analysis:**\n\n`;
  for (const reason of skillAssessment.reasoning) {
    report += `- ${reason}\n`;
  }
  report += `\n`;

  // Executive Summary
  report += `## 📊 Executive Summary\n\n`;
  report += `### Compliance Metrics\n\n`;
  report += `| Metric | Value | Status |\n`;
  report += `|--------|-------|--------|\n`;
  report += `| **Overall Compliance** | ${complianceScore.toFixed(1)}% | ${getStatusEmoji(complianceScore)} |\n`;
  report += `| **Layer Compliance** | ${layerCompliance.toFixed(1)}% | ${getStatusEmoji(layerCompliance)} |\n`;
  report += `| **Naming Consistency** | ${namingConsistency.toFixed(1)}% | ${getStatusEmoji(namingConsistency)} |\n`;
  report += `| **Structure Quality** | ${structureQuality.toFixed(1)}% | ${getStatusEmoji(structureQuality)} |\n`;
  report += `| **Cross-Feature Usage** | ${crossFeatureUsageRate.toFixed(1)}% | ${getCrossFeatureStatus(crossFeatureUsageRate)} |\n\n`;

  report += `### Violation Summary\n\n`;
  report += `- **Total Violations:** ${allViolations.length}\n`;
  report += `  - 🔴 Errors: ${errors.length} (Critical - Must Fix)\n`;
  report += `  - 🟡 Warnings: ${warnings.length} (Improvements Recommended)\n`;
  report += `- **Circular Dependencies:** ${circularDeps.length} ${circularDeps.length > 0 ? "⚠️" : "✅"}\n`;
  report += `- **Average Exports per Slice:** ${avgExportsPerSlice.toFixed(1)}\n`;
  report += `- **Dependency Depth:** ${complexityMetrics.dependencyDepth} layers\n`;
  report += `- **Most Connected Feature:** ${complexityMetrics.mostConnectedFeature.name} (${complexityMetrics.mostConnectedFeature.connections} deps)\n`;
  report += `- **Largest Feature:** ${complexityMetrics.largestFeature.name} (${complexityMetrics.largestFeature.fileCount} files)\n\n`;

  // Industry Comparison Metrics
  report += `## 📈 How You Compare\n\n`;
  report += `| Metric | Your Score | Industry Benchmark | Assessment |\n`;
  report += `|--------|------------|-------------------|------------|\n`;
  report += `| Compliance | ${complianceScore.toFixed(0)}% | 85% | ${complianceScore >= 85 ? "✅ Exceeds" : complianceScore >= 70 ? "🟡 Good" : "🔴 Below"} |\n`;
  report += `| Circular Deps | ${circularDeps.length} | 0 | ${circularDeps.length === 0 ? "✅ Perfect" : "🔴 Needs work"} |\n`;
  report += `| Exports/Slice | ${avgExportsPerSlice.toFixed(1)} | 3-8 | ${avgExportsPerSlice >= 3 && avgExportsPerSlice <= 8 ? "✅ Optimal" : "🟡 Review"} |\n`;
  report += `| Dependency Depth | ${complexityMetrics.dependencyDepth} | ≤3 | ${complexityMetrics.dependencyDepth <= 3 ? "✅ Excellent" : complexityMetrics.dependencyDepth <= 5 ? "🟡 Acceptable" : "🔴 Too deep"} |\n`;
  report += `| Complexity | ${complexityAssessment.level} | Low-Moderate | ${complexityAssessment.level === "Low" || complexityAssessment.level === "Moderate" ? "✅ Good" : "🔴 High"} |\n\n`;

  // Top 5 Issues Summary
  if (allViolations.length > 0) {
    report += `## 🎯 Top 5 Issues to Fix\n\n`;

    const prioritizedViolations = [...allViolations]
      .sort((a, b) => {
        // Sort by severity first (errors before warnings)
        if (a.severity === "error" && b.severity !== "error") return -1;
        if (b.severity === "error" && a.severity !== "error") return 1;
        // Then by validator importance
        const validatorPriority: Record<string, number> = {
          LayerValidator: 1,
          CrossFeatureValidator: 2,
          PublicApiValidator: 3,
          ConfigValidator: 4,
          StructureValidator: 5,
          NamingValidator: 6,
        };
        return (
          (validatorPriority[a.validator] || 99) -
          (validatorPriority[b.validator] || 99)
        );
      })
      .slice(0, 5);

    for (let i = 0; i < prioritizedViolations.length; i++) {
      const v = prioritizedViolations[i];
      const emoji = v.severity === "error" ? "🔴" : "🟡";
      report += `${i + 1}. ${emoji} **${v.validator.replace("Validator", "")}**: ${v.message}\n`;
      report += `   - File: \`${v.filePath.replace(context.projectRoot, "")}\`\n`;
      if (v.suggestion) {
        report += `   - Fix: ${v.suggestion}\n`;
      }
      report += `\n`;
    }
  }

  // Architecture Quality Explanation
  report += `## 🎯 Architecture Quality Analysis\n\n`;

  report += `### What This Means\n\n`;

  if (complianceScore >= 90) {
    report += `**Excellent Architecture** ✨\n\n`;
    report += `Your codebase demonstrates strong adherence to FSD principles. The architecture is well-structured, maintainable, and scalable. This indicates:\n\n`;
    report += `- Clear separation of concerns across layers\n`;
    report += `- Consistent naming conventions\n`;
    report += `- Proper feature isolation\n`;
    report += `- Well-defined public APIs\n\n`;
  } else if (complianceScore >= 70) {
    report += `**Good Architecture with Room for Improvement** 👍\n\n`;
    report += `Your codebase follows FSD principles reasonably well, but there are areas that could be improved:\n\n`;
    report += `- Some violations of layer hierarchy rules\n`;
    report += `- Inconsistent naming in some areas\n`;
    report += `- Opportunities to better define public APIs\n\n`;
  } else if (complianceScore >= 50) {
    report += `**Developing Architecture** 🔨\n\n`;
    report += `Your codebase shows understanding of FSD but needs significant improvements:\n\n`;
    report += `- Multiple layer violations that break architectural boundaries\n`;
    report += `- Inconsistent structure across features\n`;
    report += `- Naming conventions need standardization\n`;
    report += `- Public API design needs attention\n\n`;
  } else {
    report += `**Needs Major Refactoring** ⚠️\n\n`;
    report += `The current architecture has fundamental issues that need addressing:\n\n`;
    report += `- Severe violations of FSD principles\n`;
    report += `- Unclear separation between layers\n`;
    report += `- Inconsistent patterns throughout the codebase\n`;
    report += `- Public APIs are not well-defined\n\n`;
  }

  // Detailed Violations Breakdown
  report += `## 🔍 Detailed Violations Breakdown\n\n`;
  report += `| Validator | Count | Severity | Description |\n`;
  report += `|-----------|-------|----------|-------------|\n`;

  const validatorDescriptions: Record<string, string> = {
    LayerValidator:
      "Checks layer hierarchy (app → pages → widgets → features → entities → shared)",
    CrossFeatureValidator:
      "Validates cross-feature imports (only marked cross-features allowed)",
    PublicApiValidator:
      "Ensures proper public API usage through index.ts exports",
    NamingValidator:
      "Validates naming conventions (kebab-case, prefixes, etc.)",
    StructureValidator: "Checks folder structure and organization",
    ConfigValidator:
      "Validates feature.config.json and entity.config.json files",
  };

  for (const [validator, count] of violationsByValidator) {
    const validatorErrors = allViolations.filter(
      (v) => v.validator === validator && v.severity === "error",
    ).length;
    const severity = validatorErrors > 0 ? "🔴 Critical" : "🟡 Warning";
    const description = validatorDescriptions[validator] || "N/A";
    report += `| ${validator.replace("Validator", "")} | ${count} | ${severity} | ${description} |\n`;
  }
  report += `\n`;

  // Example Violations with Details
  if (allViolations.length > 0 && allViolations.length <= 20) {
    report += `## 📝 Example Violations\n\n`;
    report += `Here are specific examples of violations found:\n\n`;

    const exampleViolations = allViolations
      .filter((v) => v.severity === "error")
      .slice(0, Math.min(5, allViolations.length));

    if (exampleViolations.length === 0) {
      // If no errors, show warnings
      exampleViolations.push(
        ...allViolations.slice(0, Math.min(3, allViolations.length)),
      );
    }

    for (let i = 0; i < exampleViolations.length; i++) {
      const v = exampleViolations[i];
      const emoji = v.severity === "error" ? "🔴" : "🟡";
      report += `### ${i + 1}. ${emoji} ${v.validator.replace("Validator", "")} Violation\n\n`;
      report += `**File:** \`${v.filePath.replace(context.projectRoot, "")}\`\n`;
      if (v.line) {
        report += `**Line:** ${v.line}\n`;
      }
      report += `**Issue:** ${v.message}\n`;
      if (v.suggestion) {
        report += `**Fix:** ${v.suggestion}\n`;
      }
      if (v.codeExample) {
        report += `\n**Current Code:**\n\`\`\`typescript\n${v.codeExample.actual}\n\`\`\`\n`;
        if (v.codeExample.expected.length > 0) {
          report += `\n**Expected:**\n\`\`\`typescript\n${v.codeExample.expected[0]}\n\`\`\`\n`;
        }
      }
      report += `\n`;
    }
  }

  // Circular Dependencies
  if (circularDeps.length > 0) {
    report += `## ⚠️ Circular Dependencies Detected\n\n`;
    report += `**Count:** ${circularDeps.length} circular dependenc${circularDeps.length === 1 ? "y" : "ies"} found\n\n`;
    report += `**Impact:** Circular dependencies make code harder to understand, test, and maintain. They can lead to:\n`;
    report += `- Difficulty in determining module initialization order\n`;
    report += `- Increased coupling between features\n`;
    report += `- Challenges during refactoring\n`;
    report += `- Potential runtime errors\n\n`;

    // Visualize circular dependencies with Mermaid
    if (circularDeps.length <= 5) {
      report += `### Circular Dependency Paths\n\n`;
      for (let i = 0; i < circularDeps.length; i++) {
        const cycle = circularDeps[i];
        report += `**Cycle ${i + 1}:** ${cycle.path.join(" → ")} → ${cycle.path[0]}\n\n`;

        // Use MermaidBuilder for clean diagram generation
        report += buildCircularDependencyMermaid(cycle.path);
        report += "\n";
      }
    } else {
      // If too many cycles, just list them
      report += `### Found ${circularDeps.length} Cycles:\n\n`;
      for (let i = 0; i < Math.min(10, circularDeps.length); i++) {
        const cycle = circularDeps[i];
        report += `${i + 1}. ${cycle.path.join(" → ")} → ${cycle.path[0]}\n`;
      }
      if (circularDeps.length > 10) {
        report += `\n*... and ${circularDeps.length - 10} more cycles*\n`;
      }
      report += `\n`;
    }

    report += `**Recommendation:** Break these cycles by:\n`;
    report += `- Moving shared logic to a common entity\n`;
    report += `- Using event-driven communication\n`;
    report += `- Re-evaluating feature boundaries\n`;
    report += `- Use the \`fsd_resolve_circular_dep\` tool to analyze and fix\n\n`;
  } else {
    report += `## ✅ No Circular Dependencies\n\n`;
    report += `Great! Your architecture has no circular dependencies. This means:\n`;
    report += `- Clean dependency graph\n`;
    report += `- Features are properly isolated\n`;
    report += `- Easier to understand and maintain\n\n`;
  }

  // Dependency Graph Visualization
  report += `## 📊 Dependency Graph Visualization\n\n`;
  if (graph.edges.length > 0 && graph.edges.length <= 50) {
    report += `### Feature & Entity Dependencies\n\n`;

    // Create a set of nodes involved in circular dependencies
    const circularNodes = new Set<string>();
    const circularEdges = new Set<string>();

    for (const cycle of circularDeps) {
      for (let i = 0; i < cycle.path.length; i++) {
        const from = cycle.path[i];
        const to = cycle.path[(i + 1) % cycle.path.length];
        circularNodes.add(from);
        circularNodes.add(to);
        circularEdges.add(`${from}->${to}`);
      }
    }

    // Use MermaidBuilder for clean diagram generation
    const mainGraph = new MermaidBuilder("TD");

    // Add nodes with styling based on type and circular dependency involvement
    for (const [nodeName, node] of graph.nodes) {
      let style: "feature" | "entity" | "error" = "feature";

      if (circularNodes.has(nodeName)) {
        // Red for nodes in circular dependencies
        style = "error";
      } else if (node.type === "entity") {
        // Blue for entities
        style = "entity";
      }

      mainGraph.addNode(nodeName, nodeName, style);
    }

    // Add edges with special styling for circular dependencies
    for (const edge of graph.edges) {
      const edgeKey = `${edge.from}->${edge.to}`;
      const isCircular = circularEdges.has(edgeKey);

      if (isCircular) {
        mainGraph.connect(edge.from, edge.to, "⚠️ circular", true);
      } else {
        mainGraph.connect(edge.from, edge.to);
      }
    }

    report += mainGraph.build();
    report += `**Legend:** 🟢 Features | 🔵 Entities | 🔴 Circular Dependencies\n\n`;

    if (circularNodes.size > 0) {
      report += `*Note: ${circularNodes.size} node(s) involved in circular dependencies are highlighted in red.*\n\n`;
    }
  } else if (graph.edges.length > 50) {
    report += `**Note:** Dependency graph has ${graph.edges.length} edges - too complex to visualize. Consider breaking down into smaller modules.\n\n`;
  } else {
    report += `**Note:** No dependencies found between features and entities.\n\n`;
  }

  // Features Analysis
  report += `## 🎨 Features Analysis\n\n`;
  report += `**Total Features:** ${context.features.size}\n`;
  report += `**Cross-Features:** ${crossFeatures.length} (${crossFeatureUsageRate.toFixed(1)}%)\n\n`;

  if (context.features.size > 0) {
    report += `| Feature | Prefix | Type | Public Exports | Violations | Status |\n`;
    report += `|---------|--------|------|----------------|------------|--------|\n`;

    for (const [name, feature] of context.features) {
      const featureViolations = allViolations.filter((v) =>
        v.filePath.includes(feature.path),
      );
      const isCross = feature.config.isCrossFeature ? "🔄 Cross" : "📦 Regular";
      const status =
        featureViolations.length === 0
          ? "✅"
          : featureViolations.length <= 2
            ? "🟡"
            : "🔴";
      report += `| ${name} | \`${feature.config.prefix}\` | ${isCross} | ${feature.publicApi.length} | ${featureViolations.length} | ${status} |\n`;
    }
    report += `\n`;
  }

  // Entities Analysis
  report += `## 🧩 Entities Analysis\n\n`;
  report += `**Total Entities:** ${context.entities.size}\n\n`;

  if (context.entities.size > 0) {
    report += `| Entity | Prefix | Public Exports | Violations | Status |\n`;
    report += `|--------|--------|----------------|------------|--------|\n`;

    for (const [name, entity] of context.entities) {
      const entityViolations = allViolations.filter((v) =>
        v.filePath.includes(entity.path),
      );
      const status =
        entityViolations.length === 0
          ? "✅"
          : entityViolations.length <= 2
            ? "🟡"
            : "🔴";
      report += `| ${name} | \`${entity.config.prefix}\` | ${entity.publicApi.length} | ${entityViolations.length} | ${status} |\n`;
    }
    report += `\n`;
  }

  // Architecture Patterns Analysis
  report += `## 🏛️ Architecture Patterns\n\n`;

  // Detected Patterns
  if (patterns.length > 0) {
    const goodPatterns = patterns.filter((p) => p.type === "positive");
    const antiPatterns = patterns.filter((p) => p.type === "negative");

    if (goodPatterns.length > 0) {
      report += `### ✅ Good Patterns Detected\n\n`;
      for (const pattern of goodPatterns) {
        report += `- **${pattern.name}** (${pattern.impact} impact): ${pattern.description}\n`;
        if (pattern.instances.length <= 3) {
          report += `  - Found in: ${pattern.instances.join(", ")}\n`;
        } else {
          report += `  - Found in ${pattern.instances.length} instances\n`;
        }
      }
      report += `\n`;
    }

    if (antiPatterns.length > 0) {
      report += `### ⚠️ Anti-Patterns Detected\n\n`;
      for (const pattern of antiPatterns) {
        report += `- **${pattern.name}** (${pattern.impact} impact): ${pattern.description}\n`;
        if (pattern.instances.length <= 3) {
          report += `  - Found in: ${pattern.instances.join(", ")}\n`;
        } else {
          report += `  - Found in ${pattern.instances.length} instances\n`;
        }
        if (pattern.recommendation) {
          report += `  - *Recommendation:* ${pattern.recommendation}\n`;
        }
      }
      report += `\n`;
    }
  }

  // Complexity Assessment
  report += `### 🔬 Complexity Analysis\n\n`;
  report += `**Complexity Level:** ${complexityAssessment.level} (Score: ${complexityAssessment.score}/100)\n\n`;
  report += `**Key Insights:**\n\n`;
  for (const insight of complexityAssessment.insights) {
    report += `- ${insight}\n`;
  }
  report += `\n`;

  report += `### Cross-Feature Usage\n\n`;
  if (crossFeatureUsageRate > 30) {
    report += `⚠️ **High cross-feature usage (${crossFeatureUsageRate.toFixed(1)}%)** - Consider if all these features truly need to be shared. Over-sharing can lead to tight coupling.\n\n`;
  } else if (crossFeatureUsageRate > 10) {
    report += `✅ **Balanced cross-feature usage (${crossFeatureUsageRate.toFixed(1)}%)** - Good balance between reusability and isolation.\n\n`;
  } else {
    report += `💡 **Low cross-feature usage (${crossFeatureUsageRate.toFixed(1)}%)** - If you have shared logic, consider marking features as cross-features.\n\n`;
  }

  report += `### Public API Design\n\n`;
  if (avgExportsPerSlice < 3) {
    report += `💡 **Minimal exports (${avgExportsPerSlice.toFixed(1)} per slice)** - Very focused public APIs. Ensure all necessary components are exported.\n\n`;
  } else if (avgExportsPerSlice <= 8) {
    report += `✅ **Well-balanced exports (${avgExportsPerSlice.toFixed(1)} per slice)** - Good balance between API surface and functionality.\n\n`;
  } else {
    report += `⚠️ **Many exports (${avgExportsPerSlice.toFixed(1)} per slice)** - Consider if all exports are necessary. Large APIs are harder to maintain.\n\n`;
  }

  // Recommendations
  report += `## 💡 Recommendations\n\n`;

  if (errors.length > 0) {
    report += `### 🔴 Critical (Fix Immediately)\n\n`;
    report += `1. **Fix ${errors.length} critical violation(s)** - These violate core FSD principles and can lead to:\n`;
    report += `   - Broken dependency rules\n`;
    report += `   - Circular dependencies\n`;
    report += `   - Maintenance difficulties\n`;
    report += `   - Scalability issues\n\n`;
  }

  if (circularDeps.length > 0) {
    report += `2. **Resolve ${circularDeps.length} circular dependenc${circularDeps.length === 1 ? "y" : "ies"}** - Break dependency cycles to improve:\n`;
    report += `   - Code maintainability\n`;
    report += `   - Testing capabilities\n`;
    report += `   - Module initialization\n\n`;
  }

  if (warnings.length > 0) {
    report += `### 🟡 Important (Improve Quality)\n\n`;
    report += `1. **Address ${warnings.length} warning-level violation(s)** - These improvements will:\n`;
    report += `   - Increase code consistency\n`;
    report += `   - Improve maintainability\n`;
    report += `   - Enhance team productivity\n\n`;
  }

  if (namingConsistency < 90) {
    report += `2. **Improve naming consistency** (currently ${namingConsistency.toFixed(1)}%) - Standardize:\n`;
    report += `   - File naming conventions\n`;
    report += `   - Component naming patterns\n`;
    report += `   - Prefix usage\n\n`;
  }

  if (structureQuality < 90) {
    report += `3. **Enhance folder structure** (currently ${structureQuality.toFixed(1)}%) - Ensure:\n`;
    report += `   - Consistent folder organization\n`;
    report += `   - Required files present (index.ts, config.json)\n`;
    report += `   - Proper component placement\n\n`;
  }

  if (featuresWithoutDocs.length > 0) {
    report += `4. **Add documentation to ${featuresWithoutDocs.length} cross-feature(s)** - Document:\n`;
    report += `   - Public API usage\n`;
    report += `   - Integration guidelines\n`;
    report += `   - Example usage\n\n`;
  }

  // Best Practices
  report += `## 🌟 Best Practices for Your Team\n\n`;

  if (
    skillAssessment.level === "Architect" ||
    skillAssessment.level === "Senior"
  ) {
    report += `Based on the ${skillAssessment.level.toLowerCase()}-level architecture, consider:\n\n`;
    report += `1. **Document architectural decisions** - Share knowledge with the team\n`;
    report += `2. **Establish code review guidelines** - Maintain the high quality\n`;
    report += `3. **Create feature templates** - Speed up development while ensuring consistency\n`;
    report += `4. **Monitor dependencies** - Keep the architecture clean as it grows\n\n`;
  } else if (skillAssessment.level === "Middle") {
    report += `To reach senior/architect level, focus on:\n\n`;
    report += `1. **Master FSD layer rules** - Ensure no upward dependencies\n`;
    report += `2. **Design better public APIs** - Think about consumers of your features\n`;
    report += `3. **Reduce violations** - Aim for 90%+ compliance\n`;
    report += `4. **Document cross-features** - Help others use your shared code\n\n`;
  } else {
    report += `To improve your architecture skills:\n\n`;
    report += `1. **Study FSD documentation** - Understand the core principles\n`;
    report += `2. **Fix critical violations first** - Focus on layer hierarchy\n`;
    report += `3. **Establish naming conventions** - Create a style guide\n`;
    report += `4. **Seek code reviews** - Learn from senior developers\n`;
    report += `5. **Start small** - Fix one feature at a time\n\n`;
  }

  report += `---\n\n`;
  report += `## 📚 Next Steps\n\n`;
  report += `1. Review this report with your team\n`;
  report += `2. Prioritize fixes based on severity\n`;
  report += `3. Create tickets for critical violations\n`;
  report += `4. Set up periodic architecture reviews\n`;
  report += `5. Update your development guidelines\n\n`;
  report += `*For specific violation details, use the explain-fsd prompt to learn about FSD concepts.*\n\n`;

  // Add context rules for LLM understanding
  const violatedValidators = Array.from(
    new Set(allViolations.map((v) => v.validator)),
  );
  const relevantRules = getRelevantRules(violatedValidators);

  if (circularDeps.length > 0) {
    relevantRules.push(getCircularDependencyRule());
  }

  if (relevantRules.length > 0) {
    report += `---\n\n`;
    report += formatRulesAsContext(relevantRules);
    report += `\n`;
    report += `**Note for AI Assistants:** The above context explains the "why" behind each violation. Use this knowledge to:\n`;
    report += `- Provide detailed explanations when asked\n`;
    report += `- Suggest specific, actionable fixes\n`;
    report += `- Explain trade-offs between different solutions\n`;
    report += `- Educate developers on FSD principles\n`;
  }

  return {
    messages: [
      {
        role: "assistant" as const,
        content: {
          type: "text" as const,
          text: report,
        },
      },
    ],
  };
}

function assessDeveloperSkill(metrics: {
  complianceScore: number;
  errors: number;
  warnings: number;
  circularDeps: number;
  crossFeatureUsageRate: number;
  namingConsistency: number;
  structureQuality: number;
  layerCompliance: number;
  totalSlices: number;
  avgExportsPerSlice: number;
  hasDocumentation: boolean;
}): SkillAssessment {
  let score = 0;
  const reasoning: string[] = [];

  // Compliance score (40 points)
  const compliancePoints = (metrics.complianceScore / 100) * 40;
  score += compliancePoints;
  if (metrics.complianceScore >= 90) {
    reasoning.push(
      "✅ Excellent FSD compliance (90%+) - Shows deep understanding of architectural principles",
    );
  } else if (metrics.complianceScore >= 70) {
    reasoning.push(
      "✓ Good FSD compliance (70-90%) - Solid understanding with room for improvement",
    );
  } else {
    reasoning.push(
      "⚠️ FSD compliance needs improvement (<70%) - Requires better understanding of core principles",
    );
  }

  // Critical violations (20 points penalty)
  if (metrics.errors === 0) {
    score += 20;
    reasoning.push(
      "✅ No critical violations - Clean architecture following best practices",
    );
  } else if (metrics.errors <= 5) {
    score += 10;
    reasoning.push(
      `✓ Few critical violations (${metrics.errors}) - Minor issues that can be easily fixed`,
    );
  } else {
    reasoning.push(
      `⚠️ Multiple critical violations (${metrics.errors}) - Indicates gaps in FSD knowledge`,
    );
  }

  // Circular dependencies (15 points)
  if (metrics.circularDeps === 0) {
    score += 15;
    reasoning.push(
      "✅ No circular dependencies - Well-designed feature boundaries and clear dependencies",
    );
  } else if (metrics.circularDeps <= 2) {
    score += 7;
    reasoning.push(
      `✓ Few circular dependencies (${metrics.circularDeps}) - Mostly clean dependency graph`,
    );
  } else {
    reasoning.push(
      `⚠️ Multiple circular dependencies (${metrics.circularDeps}) - Poor feature isolation and boundary design`,
    );
  }

  // Naming consistency (10 points)
  const namingPoints = (metrics.namingConsistency / 100) * 10;
  score += namingPoints;
  if (metrics.namingConsistency >= 90) {
    reasoning.push(
      "✅ Excellent naming consistency - Clear, standardized naming conventions across codebase",
    );
  } else if (metrics.namingConsistency >= 70) {
    reasoning.push(
      "✓ Good naming consistency - Generally follows conventions with some inconsistencies",
    );
  }

  // Structure quality (10 points)
  const structurePoints = (metrics.structureQuality / 100) * 10;
  score += structurePoints;
  if (metrics.structureQuality >= 90) {
    reasoning.push(
      "✅ Well-organized structure - Consistent folder organization and file placement",
    );
  } else if (metrics.structureQuality >= 70) {
    reasoning.push("✓ Decent structure - Some organizational inconsistencies");
  }

  // Advanced patterns (5 points)
  if (metrics.crossFeatureUsageRate > 5 && metrics.crossFeatureUsageRate < 30) {
    score += 5;
    reasoning.push(
      "✅ Balanced cross-feature usage - Good reusability without over-coupling",
    );
  } else if (metrics.crossFeatureUsageRate >= 30) {
    score += 2;
    reasoning.push(
      "✓ High cross-feature usage - Consider if all shared features are necessary",
    );
  }

  // Documentation (bonus)/
  if (metrics.hasDocumentation) {
    reasoning.push(
      "✅ Cross-features are documented - Shows attention to team collaboration and maintainability",
    );
  }

  // Determine level
  let level: SkillAssessment["level"];
  if (score >= 85) {
    level = "Architect";
    reasoning.unshift(
      "🏆 **Architect Level** - Demonstrates mastery of FSD principles, clean architecture design, and best practices",
    );
  } else if (score >= 70) {
    level = "Senior";
    reasoning.unshift(
      "🌟 **Senior Level** - Strong understanding of FSD with well-structured, maintainable architecture",
    );
  } else if (score >= 50) {
    level = "Middle";
    reasoning.unshift(
      "💼 **Middle Level** - Good grasp of FSD fundamentals with areas for improvement in consistency and patterns",
    );
  } else {
    level = "Junior";
    reasoning.unshift(
      "🌱 **Junior Level** - Learning FSD principles, needs more practice with architecture patterns and conventions",
    );
  }

  return {
    level,
    score: Math.round(score),
    reasoning,
  };
}

function getStatusEmoji(score: number): string {
  if (score >= 90) return "🟢 Excellent";
  if (score >= 70) return "🟡 Good";
  if (score >= 50) return "🟠 Fair";
  return "🔴 Needs Work";
}

function getCrossFeatureStatus(rate: number): string {
  if (rate > 30) return "🟡 High";
  if (rate > 10) return "🟢 Balanced";
  return "🔵 Low";
}

function getProgressBar(score: number): string {
  const filled = Math.round(score / 10);
  return "█".repeat(filled) + "░".repeat(10 - filled);
}
