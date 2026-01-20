import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { join } from "path";
import { ValidationContext } from "./models/validation-context.js";
import { analyzeProject } from "./analyzers/file-analyzer.js";
import { loadProjectConfig } from "./utils/config-loader.js";
import { getExplainFsdPrompt } from "./prompts/explain-fsd.js";
import { getAnalyzeArchitecturePrompt } from "./prompts/analyze-architecture.js";
import { getFixingPlanPrompt } from "./prompts/fixing-plan.js";
import { fixPublicApi } from "./tools/fsd-fix-public-api.js";
import { moveSlice } from "./tools/fsd-move-slice.js";
import { resolveCircularDependency } from "./tools/fsd-resolve-circular-dep.js";
import { LayerValidator } from "./validators/layer-validator.js";
import { CrossFeatureValidator } from "./validators/cross-feature-validator.js";
import { PublicApiValidator } from "./validators/public-api-validator.js";
import { NamingValidator } from "./validators/naming-validator.js";
import { StructureValidator } from "./validators/structure-validator.js";
import { ConfigValidator } from "./validators/config-validator.js";

export class FsdMcpServer {
  private server: Server;
  private context: ValidationContext | null = null;

  constructor() {
    this.server = new Server(
      {
        name: "mcp-fsd-validator",
        version: "1.0.0",
      },
      {
        capabilities: {
          prompts: {},
          tools: {},
        },
      },
    );

    this.setupHandlers();
  }

  private setupHandlers(): void {
    // List prompts
    this.server.setRequestHandler(ListPromptsRequestSchema, async () => ({
      prompts: [
        {
          name: "analyze-architecture",
          description:
            "Comprehensive FSD architecture analysis with skill level assessment, detailed explanations, and recommendations",
          arguments: [],
        },
        {
          name: "explain-fsd",
          description:
            "Educational prompt about FSD concepts and best practices",
          arguments: [
            {
              name: "topic",
              description:
                "FSD topic to explain (layers, features, entities, cross-features, public-api)",
              required: true,
            },
          ],
        },
        {
          name: "fixing-plan",
          description:
            "Generate an actionable plan to fix FSD violations with guided tool usage",
          arguments: [],
        },
      ],
    }));

    // Get prompt
    this.server.setRequestHandler(GetPromptRequestSchema, async (request) => {
      await this.ensureContext();

      if (!this.context) {
        throw new Error("Failed to initialize validation context");
      }

      const { name, arguments: args } = request.params;

      switch (name) {
        case "analyze-architecture":
          return await getAnalyzeArchitecturePrompt(this.context);
        case "explain-fsd":
          return await getExplainFsdPrompt(this.context, args as any);
        case "fixing-plan":
          // Run all validators to get violations
          const validators = [
            new LayerValidator(this.context),
            new CrossFeatureValidator(this.context),
            new PublicApiValidator(this.context),
            new NamingValidator(this.context),
            new StructureValidator(this.context),
            new ConfigValidator(this.context),
          ];

          const allViolations = [];
          for (const validator of validators) {
            const violations = await validator.validate();
            allViolations.push(...violations);
          }

          // Get the analysis report for context
          const analysisResult = await getAnalyzeArchitecturePrompt(
            this.context,
          );
          const analysisReport =
            typeof analysisResult.messages[0].content === "string"
              ? analysisResult.messages[0].content
              : analysisResult.messages[0].content.text;

          return await getFixingPlanPrompt(
            this.context,
            allViolations,
            analysisReport,
          );
        default:
          throw new Error(`Unknown prompt: ${name}`);
      }
    });

    // List tools
    this.server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: [
        {
          name: "fsd_fix_public_api",
          description:
            "Creates or updates the index.ts file for a slice with proper re-exports",
          inputSchema: {
            type: "object",
            properties: {
              slicePath: {
                type: "string",
                description:
                  "Absolute path to the slice directory (e.g., /path/to/src/features/auth)",
              },
            },
            required: ["slicePath"],
          },
        },
        {
          name: "fsd_move_slice",
          description:
            "Moves a slice from one location to another and updates all import paths across the project",
          inputSchema: {
            type: "object",
            properties: {
              sourcePath: {
                type: "string",
                description: "Absolute path to the source slice directory",
              },
              destinationPath: {
                type: "string",
                description: "Absolute path to the destination slice directory",
              },
              projectRoot: {
                type: "string",
                description: "Absolute path to the project root directory",
              },
            },
            required: ["sourcePath", "destinationPath", "projectRoot"],
          },
        },
        {
          name: "fsd_resolve_circular_dep",
          description:
            "Analyzes and optionally resolves circular dependencies between slices",
          inputSchema: {
            type: "object",
            properties: {
              slicePathA: {
                type: "string",
                description: "Absolute path to the first slice",
              },
              slicePathB: {
                type: "string",
                description: "Absolute path to the second slice",
              },
              strategy: {
                type: "string",
                enum: ["analyze_only", "extract_shared", "event_bus"],
                description:
                  "Resolution strategy: analyze_only (recommend), extract_shared (create new entity), event_bus (suggest event-driven pattern)",
              },
              projectRoot: {
                type: "string",
                description: "Absolute path to the project root directory",
              },
            },
            required: ["slicePathA", "slicePathB", "strategy", "projectRoot"],
          },
        },
      ],
    }));

    // Call tool
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      switch (name) {
        case "fsd_fix_public_api": {
          const { slicePath } = args as { slicePath: string };
          const result = await fixPublicApi(slicePath);
          return {
            content: [
              {
                type: "text" as const,
                text: JSON.stringify(result, null, 2),
              },
            ],
          };
        }

        case "fsd_move_slice": {
          const { sourcePath, destinationPath, projectRoot } = args as {
            sourcePath: string;
            destinationPath: string;
            projectRoot: string;
          };
          const result = await moveSlice(
            sourcePath,
            destinationPath,
            projectRoot,
          );
          return {
            content: [
              {
                type: "text" as const,
                text: JSON.stringify(result, null, 2),
              },
            ],
          };
        }

        case "fsd_resolve_circular_dep": {
          const { slicePathA, slicePathB, strategy, projectRoot } = args as {
            slicePathA: string;
            slicePathB: string;
            strategy: "analyze_only" | "extract_shared" | "event_bus";
            projectRoot: string;
          };
          const result = await resolveCircularDependency(
            slicePathA,
            slicePathB,
            strategy,
            projectRoot,
          );
          return {
            content: [
              {
                type: "text" as const,
                text: JSON.stringify(result, null, 2),
              },
            ],
          };
        }

        default:
          throw new Error(`Unknown tool: ${name}`);
      }
    });
  }

  private async ensureContext(): Promise<void> {
    if (this.context) {
      return;
    }

    // Load configuration
    const configPath = join(process.cwd(), "config.json");
    console.error("[DEBUG] cwd:", process.cwd());
    console.error("[DEBUG] configPath:", configPath);

    const config = await loadProjectConfig(configPath);
    console.error("[DEBUG] config.projectRoot:", config.projectRoot);

    // Analyze project
    const projectRoot = join(process.cwd(), config.projectRoot);
    const srcPath = join(projectRoot, config.srcPath);
    console.error("[DEBUG] projectRoot:", projectRoot);
    console.error("[DEBUG] srcPath:", srcPath);

    const { features, entities } = await analyzeProject(srcPath);
    console.error("[DEBUG] features found:", features.size);
    console.error("[DEBUG] entities found:", entities.size);

    // Debug feature paths
    for (const [name, feature] of features) {
      console.error("[DEBUG] feature:", name, "path:", feature.path);
    }

    // Create context
    this.context = {
      projectRoot,
      srcPath,
      features,
      entities,
      config,
    };
  }

  async run(): Promise<void> {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    console.error("FSD MCP Server running on stdio");
  }
}
