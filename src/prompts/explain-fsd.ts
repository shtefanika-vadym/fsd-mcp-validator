import type { ValidationContext } from "../models/validation-context.js";

interface ExplainFsdArgs {
  topic: string;
}

const FSD_EXPLANATIONS: Record<string, string> = {
  layers: `Feature-Sliced Design uses a hierarchical layer structure:

**Layer Hierarchy (top to bottom):**
1. **app** - Application initialization, global providers, routing
2. **pages** - Full page components, composed from widgets and features
3. **widgets** - Large composite UI blocks, composed from features
4. **features** - User-facing functionality and business logic
5. **entities** - Business entities and domain models
6. **shared** - Reusable utilities, UI kit, API clients

**Import Rules:**
- Lower layers can be imported by higher layers
- Higher layers CANNOT be imported by lower layers
- Example: features can import from entities and shared, but NOT from widgets, pages, or app

This hierarchy ensures unidirectional data flow and prevents circular dependencies.`,

  features: `Features are user-facing functionality units in FSD.

**Structure:**
\`\`\`
features/
  feature-name/
    feature.config.json    # Required: { "prefix": "featureName" }
    index.ts               # Required: Public API
    components/            # React components
    hooks/                 # Custom hooks
    types/                 # TypeScript types
    utils/                 # Utility functions
    const/                 # Constants
    schemas/               # Validation schemas
\`\`\`

**Key Concepts:**
- Features should be isolated and independent
- Features communicate through public APIs (index.ts)
- Features can only import other features if they're marked as "cross-features"
- Each feature has a unique prefix for naming (e.g., "dialogue-message.tsx")

**Cross-Features:**
Features with \`"isCrossFeature": true\` can be imported by other features. They must include cross-feature-usage.md documentation.`,

  entities: `Entities represent business domain models in FSD.

**Structure:**
\`\`\`
entities/
  entity-name/
    entity.config.json     # Required: { "prefix": "entityName" }
    index.ts               # Required: Public API
    components/            # Entity-specific components
    types/                 # Entity type definitions
    utils/                 # Entity utilities
\`\`\`

**Key Concepts:**
- Entities are reusable across multiple features
- Entities contain business logic and data models
- Entities have no dependencies on features or widgets
- Entities can depend on other entities and shared
- Each entity has a unique prefix for naming`,

  "cross-features": `Cross-features are features that can be imported by other features.

**How to Create a Cross-Feature:**
1. Set \`"isCrossFeature": true\` in feature.config.json
2. Create cross-feature-usage.md documentation
3. Design with reusability in mind

**Documentation Requirements (cross-feature-usage.md):**
- Purpose: What does this feature provide?
- Usage: How should other features use it?
- Examples: Code examples
- Dependencies: What does it depend on?
- Limitations: What it shouldn't be used for

**Guidelines:**
- Cross-features should be stable and well-tested
- Avoid tight coupling with specific features
- Keep the public API minimal and clear
- Document breaking changes carefully`,

  "public-api": `Public API is how features and entities expose their functionality.

**index.ts Pattern:**
\`\`\`typescript
// Export public components
export { FeatureComponent } from './components/feature-component';

// Export public hooks
export { useFeatureHook } from './hooks/use-feature-hook';

// Export public types
export type { FeatureType, FeatureConfig } from './types/feature-type';

// DON'T export internal utilities or implementation details
\`\`\`

**Import Rules:**
- ✅ External imports: \`import { Component } from '@/features/feature-name'\`
- ✅ Internal imports (within same slice): \`import { util } from './utils/util'\`
- ❌ Deep imports: \`import { Component } from '@/features/feature-name/components/component'\`

**Benefits:**
- Clear boundaries between modules
- Easy to refactor internals without breaking dependents
- Explicit public contract`,

  "naming-conventions": `FSD uses strict naming conventions for consistency.

**Files:**
- Format: \`{prefix}-{name}.ts(x)\`
- Case: kebab-case
- Example: \`dialogue-message.tsx\`

**Components:**
- Format: \`{Prefix}{Name}\`
- Case: PascalCase
- Example: \`DialogueMessage\`

**Hooks:**
- Format: \`use-{prefix}-{name}.ts\`
- Example: \`use-dialogue-messages.ts\`

**Types:**
- Format: \`{Prefix}{Name}Type\` or \`{Prefix}{Name}Config\`
- Example: \`DialogueMessageType\`

**Acronyms:**
Keep common acronyms in all caps: AI, CAI, PBX, FSX, API, URL`,
};

export async function getExplainFsdPrompt(
  context: ValidationContext,
  args: ExplainFsdArgs,
) {
  const { topic } = args;

  const explanation = FSD_EXPLANATIONS[topic];

  if (!explanation) {
    const availableTopics = Object.keys(FSD_EXPLANATIONS).join(", ");
    return {
      messages: [
        {
          role: "user" as const,
          content: {
            type: "text" as const,
            text: `Topic "${topic}" not found. Available topics: ${availableTopics}`,
          },
        },
      ],
    };
  }

  const prompt = `I'd like to learn about Feature-Sliced Design. Please explain the "${topic}" concept in detail.\n\n${explanation}\n\nDo you have any questions about ${topic}?`;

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
