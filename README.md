# FSD MCP Validator

A Model Context Protocol (MCP) server for analyzing and learning Feature-Sliced Design (FSD) architecture in TypeScript/React projects through Claude. Get comprehensive architecture reports, automatic fixes, and interactive FSD education directly in your Claude conversations.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-22-green.svg)](https://nodejs.org/)
[![Code Style: Prettier](https://img.shields.io/badge/code_style-prettier-ff69b4.svg)](https://prettier.io/)
[![Linter: ESLint](https://img.shields.io/badge/linter-ESLint-4B32C3.svg)](https://eslint.org/)

## 🌟 Overview

FSD MCP Validator is a powerful development tool that helps teams understand and improve their Feature-Sliced Design architecture through Claude. It provides:

- **📊 Deep Architecture Analysis** - Comprehensive reports with developer skill level assessment (Junior/Middle/Senior/Architect), compliance metrics, violation breakdowns, circular dependency detection with Mermaid diagrams, pattern detection, complexity analysis, industry benchmarks, and prioritized recommendations
- **💡 FSD Learning Assistant** - Interactive explanations of FSD concepts, patterns, and best practices tailored to your learning needs
- **🔧 Automated Fixing Tools** - Fix public APIs, resolve circular dependencies, move slices, and more with intelligent automation
- **📋 Action Plans** - Get step-by-step fixing plans for all violations with tool recommendations

## ✨ What's New

### Enhanced Analysis Features
- **🎯 Top 5 Issues Summary** - Prioritized list of most critical violations
- **📊 Industry Comparison** - See how your codebase compares to industry standards
- **🏗️ Architecture Pattern Detection** - Identifies 10+ patterns including God Features, Hub Features, Clean Separation, and more
- **📈 Complexity Metrics** - Detailed metrics on file counts, dependency depth, coupling, and imports per file
- **🎨 Visual Mermaid Diagrams** - Dependency graphs and circular dependency visualization
- **💡 FSD Knowledge Base Integration** - Contextual explanations for why violations occur
- **👨‍💻 Skill Level Assessment** - Automatic evaluation of team's architecture skills with scoring breakdown

### Code Quality
- **✅ Clean TypeScript** - 100% type-safe with no `any` types
- **🎨 Prettier Integration** - Consistent code formatting across the entire codebase
- **📏 ESLint Configuration** - Strict linting rules for Node.js TypeScript projects
- **📦 Zero ESLint Warnings** - All code quality issues resolved
- **🔄 Refactored Architecture** - Extracted complex functions into smaller, testable units

## 🚀 Quick Start

1. Clone and build the MCP server
2. Configure `config.json` to point to your FSD project
3. Add the server using `claude mcp add-json` command
4. Verify installation with `claude mcp list` (should show `connected`)
5. Restart Claude Desktop
6. Ask Claude to analyze your architecture or fix violations!

See [Installation](#-installation) for detailed instructions.

## 📦 Installation

### Prerequisites

- **Node.js** 22 or higher (LTS recommended)
- **Claude Desktop** app installed
- A TypeScript/React project using Feature-Sliced Design

> **Note**: Node.js 22 is recommended for best performance and compatibility. Use `nvm use` if you have nvm installed.

### Setup

#### 1. Clone and Build

```bash
git clone https://github.com/shtefanika-vadym/fsd-mcp-validator.git
cd fsd-mcp-validator
npm install
npm run build
```

#### 2. Configure Your Project

**IMPORTANT:** Before you start coding in your FSD project, you must:
1. Copy `config.example.json` to `config.json`
2. Adjust the `projectRoot` path to point to your FSD project
3. Customize other settings as needed

Create a `config.json` file in the `fsd-mcp-validator` directory:

```bash
cd fsd-mcp-validator
cp config.example.json config.json
```

Edit `config.json` to point to your FSD project:

```json
{
  "projectRoot": "../your-react-app",
  "srcPath": "src",
  "validators": {
    "layer-hierarchy": { "enabled": true, "severity": "error" },
    "cross-feature": { "enabled": true, "severity": "error" },
    "public-api": { "enabled": true, "severity": "error" },
    "naming": { "enabled": true, "severity": "warning" },
    "structure": { "enabled": true, "severity": "warning" },
    "config": { "enabled": true, "severity": "error" }
  },
  "requiredFolders": ["index.ts"],
  "recommendedFolders": ["components", "types"],
  "optionalFolders": ["hooks", "utils", "const", "schemas"]
}
```

#### 3. Add to Claude Desktop

You can add the MCP server using either the CLI or by editing the config file manually.

**Option A: Using Claude CLI (Recommended)**

```bash
claude mcp add-json fsd-validator '{
  "type": "stdio",
  "command": "node",
  "args": ["/Users/username/projects/fsd-mcp/dist/index.js"],
  "cwd": "/Users/username/projects/fsd-mcp"
}'
```

**Important:** Replace the paths with your actual absolute paths.

**Option B: Manual Configuration**

Edit your Claude Desktop configuration file:

**On macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
**On Windows**: `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "fsd-validator": {
      "command": "node",
      "args": ["/absolute/path/to/fsd-mcp-validator/dist/index.js"],
      "cwd": "/absolute/path/to/fsd-mcp-validator"
    }
  }
}
```

**Important:** Replace `/absolute/path/to/fsd-mcp-validator` with the actual absolute path where you cloned the repository.

#### 4. Verify Installation

Check that the MCP server is connected:

```bash
claude mcp list
```

You should see output similar to:

```
fsd-validator: connected
```

If you see `disconnected` or the server doesn't appear, check the [Troubleshooting](#-troubleshooting) section.

#### 5. Restart Claude Desktop

Restart Claude Desktop to load the MCP server. You should now see the FSD Validator prompts and tools available in Claude.

## ⚙️ Configuration Options

The `config.json` file supports the following options:

| Option | Description | Default |
|--------|-------------|---------|
| `projectRoot` | Root directory of your FSD project (relative to MCP server) | `"../"` |
| `srcPath` | Source directory containing FSD structure | `"src"` |
| `validators` | Enable/disable validators and set severity levels | See example above |
| `requiredFolders` | Folders that must exist in every feature/entity | `["index.ts"]` |
| `recommendedFolders` | Folders that should exist | `["components", "types"]` |
| `optionalFolders` | Folders that are optional | `["hooks", "utils", "const", "schemas"]` |

## 🛠️ MCP Features

Once installed, you have access to **3 powerful prompts** and **3 automated tools**. Simply ask Claude naturally!

### 📋 Prompts

#### 1. **analyze-architecture** 📊

Get a comprehensive analysis of your FSD architecture with 8 major sections:

**What you get:**
- **👨‍💻 Developer Skill Level Assessment** - Junior/Middle/Senior/Architect rating with detailed scoring breakdown
- **📊 Executive Summary** - Overall compliance, violations, circular dependencies, and key metrics
- **📈 Industry Comparison** - See how you stack up against industry benchmarks
- **🎯 Top 5 Issues** - Most critical violations prioritized by severity
- **📝 Detailed Violation Examples** - Real code examples with fixes
- **🏛️ Architecture Patterns** - Good patterns and anti-patterns detected in your codebase
- **📊 Dependency Graph Visualization** - Mermaid diagrams showing your architecture
- **💡 FSD Knowledge Base** - Contextual explanations of WHY violations occur
- **🎯 Actionable Recommendations** - Prioritized by severity with concrete next steps

**Example prompts:**
- "Analyze my architecture"
- "Show me the architecture analysis"
- "How is my FSD project doing?"
- "What's my team's skill level based on the code?"
- "Give me a detailed analysis with recommendations"

#### 2. **explain-fsd** 💡

Get educational explanations about FSD architecture patterns and best practices.

**What you get:**
- Clear explanations of FSD concepts
- Real-world examples and use cases
- Best practices and common pitfalls
- Interactive Q&A about FSD patterns

**Example prompts:**
- "Explain FSD layers to me"
- "Help me understand cross-features"
- "What are the public API rules in FSD?"
- "How should I structure a feature?"
- "What's the difference between features and entities?"
- "Teach me about FSD naming conventions"

#### 3. **fixing-plan** 📋

Generate a comprehensive, step-by-step plan to fix all violations in your codebase.

**What you get:**
- Prioritized fixing strategy
- Step-by-step instructions for each violation
- Tool recommendations for automated fixes
- Estimated complexity for each fix
- Dependencies between fixes

**Example prompts:**
- "Create a fixing plan for my violations"
- "How do I fix all these issues?"
- "Give me a step-by-step plan to improve my architecture"
- "What should I fix first?"

### 🔧 Tools

#### 1. **fsd_fix_public_api**

Automatically creates or updates the `index.ts` file for a slice with proper re-exports.

**What it does:**
- Scans all files in a slice
- Extracts all exported items (components, hooks, types, utils)
- Generates organized `index.ts` with proper exports
- Organizes exports by segment (types, model, api, lib, hooks, components, ui)

**Usage:**
```
"Fix the public API for features/auth"
"Create index.ts for entities/user"
"Update the public exports for this slice"
```

**Parameters:**
- `slicePath` - Absolute path to the slice directory

#### 2. **fsd_move_slice**

Moves a slice from one location to another and automatically updates all import paths across the project.

**What it does:**
- Moves slice directory to new location
- Scans entire project for imports
- Updates all import paths automatically
- Preserves code structure and formatting

**Usage:**
```
"Move features/auth to features/authentication"
"Rename the user entity"
"Move this feature to a different layer"
```

**Parameters:**
- `sourcePath` - Absolute path to the source slice
- `destinationPath` - Absolute path where slice should be moved
- `projectRoot` - Absolute path to the project root

#### 3. **fsd_resolve_circular_dep**

Analyzes and optionally resolves circular dependencies between slices using multiple strategies.

**What it does:**
- Detects circular dependencies between two slices
- Analyzes what's being imported in each direction
- Offers three resolution strategies:
  - **analyze_only** - Just analyze and provide recommendations
  - **extract_shared** - Create a new shared entity with common code
  - **event_bus** - Suggest event-driven communication pattern

**Usage:**
```
"Resolve the circular dependency between auth and profile"
"Analyze the circular dep between these features"
"Extract shared code from user and auth features"
```

**Parameters:**
- `slicePathA` - Absolute path to the first slice
- `slicePathB` - Absolute path to the second slice
- `strategy` - Resolution strategy: `analyze_only` | `extract_shared` | `event_bus`
- `projectRoot` - Absolute path to the project root

## 📋 FSD Validation Rules

### Layer Hierarchy

```
app (5) → pages (4) → widgets (3) → features (2) → entities (1) → shared (0)
```

- ✅ Higher layers can import from lower layers
- ❌ Lower layers cannot import from higher layers
- ✅ Features can only import designated cross-features
- ✅ Entities can be imported by any layer

### Cross-Feature Imports

- Features must set `isCrossFeature: true` to be importable by other features
- Unauthorized feature-to-feature imports are violations
- Entities have no import restrictions

### Public API

- External imports **must** use `@/features/{name}` or `@/entities/{name}`
- Internal imports within same slice use **relative paths**
- All public exports **must** be declared in `index.ts`

### Naming Conventions

| Type | Format | Example |
|------|--------|---------|
| Files | `{prefix}-{name}.ts(x)` | `auth-login.tsx` |
| Components | `{Prefix}{Name}` | `AuthLogin` |
| Hooks | `use-{prefix}-{name}.ts` | `use-auth-login.ts` |
| Types | `{Prefix}{Name}Type` | `AuthLoginType` |
| Acronyms | ALL CAPS | `AI`, `API`, `PBX` |

### Structure Requirements

| Folder | Required | Description |
|--------|----------|-------------|
| `index.ts` | ✅ Yes | Public API exports |
| `feature.config.json` | ✅ Yes | Feature configuration |
| `components/` | ⭐ Recommended | React components |
| `types/` | ⭐ Recommended | TypeScript types |
| `hooks/` | 🔵 Optional | Custom React hooks |
| `utils/` | 🔵 Optional | Utility functions |
| `const/` | 🔵 Optional | Constants |
| `schemas/` | 🔵 Optional | Zod schemas |

### Config Files

```json
{
  "prefix": "auth",           // Required: Unique prefix
  "isCrossFeature": false    // Optional: Allow cross-feature imports
}
```

- Must have unique `prefix` field
- Optional `isCrossFeature` boolean
- Valid JSON format required

## 💬 Using with Claude

Once the MCP server is configured, simply chat with Claude naturally! Here are some example conversations:

**Get Architecture Analysis:**
> "Analyze my architecture"
>
> Claude will provide a comprehensive 8-section report including skill level assessment, industry comparison, top 5 issues, pattern detection, complexity metrics, Mermaid diagrams, and actionable recommendations

> "What's my team's skill level based on the code?"
>
> Claude will assess if the architecture shows junior, middle, senior, or architect-level skills with detailed reasoning

> "Show me the circular dependencies in my project"
>
> Claude will visualize circular dependencies with Mermaid diagrams and explain their impact

**Get Fixing Plans:**
> "Create a fixing plan for all violations"
>
> Claude will generate a step-by-step plan with prioritized fixes and tool recommendations

> "How do I fix the public API violations?"
>
> Claude will guide you through fixing with the `fsd_fix_public_api` tool

**Learn FSD Concepts:**
> "Explain FSD layers to me"
>
> Claude will explain the layer hierarchy with real examples

> "What are cross-features and when should I use them?"
>
> Claude will teach you about cross-feature patterns with best practices

**Automated Fixes:**
> "Fix the public API for features/auth"
>
> Claude will use the `fsd_fix_public_api` tool to automatically generate index.ts

> "Resolve the circular dependency between user and profile"
>
> Claude will use `fsd_resolve_circular_dep` to analyze and suggest solutions

## 🔧 Development

### Project Structure

```
fsd-mcp-validator/
├── src/
│   ├── index.ts              # MCP server entry point
│   ├── server.ts             # Server implementation
│   ├── prompts/              # 3 MCP prompts
│   │   ├── analyze-architecture.ts
│   │   ├── explain-fsd.ts
│   │   └── fixing-plan.ts
│   ├── tools/                # 3 MCP tools
│   │   ├── fsd-fix-public-api.ts
│   │   ├── fsd-move-slice.ts
│   │   └── fsd-resolve-circular-dep.ts
│   ├── validators/           # 6 core validators
│   │   ├── layer-validator.ts
│   │   ├── cross-feature-validator.ts
│   │   ├── public-api-validator.ts
│   │   ├── naming-validator.ts
│   │   ├── structure-validator.ts
│   │   └── config-validator.ts
│   ├── analyzers/            # Code analysis utilities
│   │   ├── ast-parser.ts
│   │   ├── dependency-graph.ts
│   │   ├── pattern-detector.ts
│   │   ├── complexity-analyzer.ts
│   │   ├── import-analyzer.ts
│   │   └── file-analyzer.ts
│   ├── utils/                # Helper utilities
│   │   ├── mermaid-builder.ts
│   │   ├── fsd-knowledge-base.ts
│   │   └── ...
│   ├── models/               # TypeScript types
│   └── context/              # Validation context
├── .nvmrc                    # Node.js version (22)
├── .prettierrc.json          # Prettier configuration
├── eslint.config.mjs         # ESLint configuration
├── config.json               # Project configuration
├── package.json
├── tsconfig.json
└── README.md
```

### Build Commands

```bash
# Install dependencies
npm install

# Build the project
npm run build

# Watch mode for development
npm run dev

# Run ESLint
npm run lint

# Fix ESLint issues
npm run lint:fix

# Format code with Prettier
npm run format

# Check formatting
npm run format:check
```

### Code Quality Standards

This project maintains high code quality standards:

- **✅ 100% TypeScript** - No `any` types allowed
- **✅ Zero ESLint Warnings** - Strict linting enforced
- **✅ Prettier Formatted** - Consistent code style
- **✅ Modular Architecture** - Small, focused functions
- **✅ Type Safety** - Proper types from AST library
- **✅ Clean Code** - No unused imports or variables

### Adding Custom Validators

Create a new validator in `src/validators/`:

```typescript
import { BaseValidator } from './base-validator.js';
import type { Violation } from '../models/violation.js';
import type { ValidationContext } from '../models/validation-context.js';

export class CustomValidator extends BaseValidator {
  constructor(context: ValidationContext) {
    super('custom', context);
  }

  async validate(): Promise<Violation[]> {
    if (!this.isEnabled()) {
      return [];
    }

    const violations: Violation[] = [];

    // Your validation logic here

    return violations;
  }
}
```

Register in `src/server.ts`:

```typescript
import { CustomValidator } from './validators/custom-validator.js';

// Add to validators list
const validators = [
  new LayerValidator(context),
  new CustomValidator(context),
  // ...
];
```

## 🐛 Troubleshooting

### MCP Server Not Appearing in Claude

1. **Check connection status:**
   ```bash
   claude mcp list
   ```
   Look for `fsd-validator` with status `connected`. If it shows `disconnected` or doesn't appear, continue troubleshooting.

2. Ensure you've run `npm run build` in the `fsd-mcp-validator` directory

3. Check that the paths in your configuration are **absolute** paths (not relative)

4. Verify the `cwd` points to the `fsd-mcp-validator` directory

5. **Restart Claude Desktop** completely (quit and reopen)

6. Check Claude Desktop logs for errors:
   - **macOS**: `~/Library/Logs/Claude/mcp*.log`
   - **Windows**: `%APPDATA%\Claude\logs\mcp*.log`

7. If using the CLI method, try removing and re-adding:
   ```bash
   claude mcp remove fsd-validator
   claude mcp add-json fsd-validator '{...}'
   ```

### Tools Not Finding Your Project

1. Check `config.json` in the MCP server directory
2. Ensure `projectRoot` path is correct (relative to MCP server location)
3. Verify your project has `src/features` and/or `src/entities` directories
4. Try using absolute paths in `projectRoot` if relative paths don't work

### Violations Not Detected

1. Verify validator settings are enabled in `config.json`
2. Ensure your features/entities have `feature.config.json` or `entity.config.json` files
3. Check that `srcPath` in config matches your project structure
4. Review layer hierarchy configuration matches your project

### Performance Issues

- Large codebases may take longer to analyze (this is normal)
- Ask Claude to validate specific paths instead of the entire project
- Consider disabling unused validators in `config.json`

### Node.js Version Issues

- Ensure you're using Node.js 22 or higher
- Run `node --version` to check your current version
- Use `nvm use` if you have nvm installed with the `.nvmrc` file
- Install Node.js 22 LTS from [nodejs.org](https://nodejs.org/)

## 🤝 Contributing

Contributions are welcome! Here's how to get started:

1. **Fork the repository**
2. **Create a feature branch** (`git checkout -b feature/amazing-feature`)
3. **Commit your changes** with conventional commits
4. **Ensure code quality:**
   ```bash
   npm run lint
   npm run format
   npm run build
   ```
5. **Push to the branch** (`git push origin feature/amazing-feature`)
6. **Open a Pull Request**

### Development Guidelines

- Write clean, type-safe TypeScript (no `any` types)
- Follow existing code style (enforced by Prettier and ESLint)
- Extract complex logic into small, focused functions
- Add JSDoc comments for public APIs
- Update documentation for changes
- Ensure all linting and formatting passes
- Test manually with Claude Desktop

### Areas for Contribution

- Additional validators for other FSD rules
- New MCP tools for automated fixes
- Enhanced pattern detection algorithms
- Performance optimizations for large codebases
- Documentation improvements and examples
- Bug fixes and edge case handling
- Unit and integration tests

## 📄 License

MIT License

Copyright (c) 2024 Vadym Shtefanika

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## 🔗 Links

- [Feature-Sliced Design Documentation](https://feature-sliced.design/)
- [Model Context Protocol](https://modelcontextprotocol.io/)
- [Report Issues](https://github.com/shtefanika-vadym/fsd-mcp-validator/issues)
- [Request Features](https://github.com/shtefanika-vadym/fsd-mcp-validator/issues/new)
- [Discussions](https://github.com/shtefanika-vadym/fsd-mcp-validator/discussions)

## 🙏 Acknowledgments

- Feature-Sliced Design community for the excellent architecture methodology
- Model Context Protocol team for enabling AI-powered development tools
- Claude AI for making this integration possible
- All contributors and users who help improve this tool

---

Made with ❤️ for better software architecture

**Star ⭐ this repository if you find it helpful!**
