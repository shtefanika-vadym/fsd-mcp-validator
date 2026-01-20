/**
 * FSD (Feature-Sliced Design) Knowledge Base
 *
 * This module contains the core FSD documentation and rules that explain
 * WHY certain violations occur. This context helps LLMs provide better
 * explanations and fixes.
 */

export type FsdRule = {
  category: string;
  title: string;
  description: string;
  rationale: string;
  examples: {
    bad: string;
    good: string;
  };
  references?: string[];
};

export const FSD_RULES: Record<string, FsdRule> = {
  LAYER_HIERARCHY: {
    category: "LayerValidator",
    title: "Layer Hierarchy Rule",
    description: `
FSD defines a strict layer hierarchy from top to bottom:
- app (layer 5): Application-wide initialization, routing, providers
- pages (layer 4): Complete application pages/screens
- widgets (layer 3): Complex UI blocks composed from features
- features (layer 2): Business features (user scenarios)
- entities (layer 1): Business entities (models, DTOs)
- shared (layer 0): Reusable infrastructure code

RULE: Higher layers can import from lower layers only. Lower layers CANNOT import from higher layers.
This creates a unidirectional data flow and prevents circular dependencies.
    `,
    rationale: `
The layer hierarchy exists to:
1. Prevent circular dependencies between modules
2. Make the codebase predictable and easier to understand
3. Enable independent development of features
4. Allow easier testing (lower layers don't depend on higher layers)
5. Support incremental migration and refactoring
    `,
    examples: {
      bad: `// ❌ BAD: Entity importing from Feature (lower layer importing from higher)
// src/entities/user/model.ts
import { loginUser } from '@/features/auth'; // WRONG!

export class User {
  login() {
    return loginUser(this);
  }
}`,
      good: `// ✅ GOOD: Feature importing from Entity (higher layer importing from lower)
// src/features/auth/model.ts
import { User } from '@/entities/user';

export function loginUser(user: User) {
  // Feature uses entity
  return authenticateUser(user);
}`,
    },
    references: [
      "https://feature-sliced.design/docs/reference/layers",
      "https://feature-sliced.design/docs/guides/examples/auth",
    ],
  },

  CROSS_FEATURE_IMPORTS: {
    category: "CrossFeatureValidator",
    title: "Cross-Feature Import Rule",
    description: `
Features within the same layer (e.g., features/) should be independent and isolated.

RULE: Features can only import from other features if those features are explicitly marked as "cross-features" with isCrossFeature: true.

A cross-feature is a feature designed to be used by multiple other features. It must:
1. Have isCrossFeature: true in its config
2. Have comprehensive documentation (cross-feature-usage.md)
3. Have a stable, well-defined public API
4. Be designed for reusability, not just one use case
    `,
    rationale: `
Feature isolation is critical because:
1. Features represent independent user scenarios/business capabilities
2. Tight coupling between features makes code harder to maintain
3. Changes to one feature shouldn't break others
4. Features should be potentially extractable into separate packages
5. Cross-feature imports should be intentional, not accidental

If Feature A needs functionality from Feature B, consider:
- Is this shared logic? Move it to entities/ or shared/
- Is Feature B truly cross-cutting? Mark it as isCrossFeature
- Can you use event-driven communication instead?
    `,
    examples: {
      bad: `// ❌ BAD: Feature importing from another regular feature
// src/features/checkout/model.ts
import { validateCart } from '@/features/cart'; // WRONG if cart is not cross-feature

export function processCheckout() {
  validateCart(); // Tight coupling
}`,
      good: `// ✅ GOOD Option 1: Move shared logic to entity
// src/entities/cart/lib/validation.ts
export function validateCart(cart: Cart) { ... }

// src/features/checkout/model.ts
import { validateCart } from '@/entities/cart';

// ✅ GOOD Option 2: Mark as cross-feature
// src/features/cart/feature.config.json
{ "prefix": "cart", "isCrossFeature": true }

// src/features/checkout/model.ts
import { validateCart } from '@/features/cart'; // OK now!`,
    },
    references: [
      "https://feature-sliced.design/docs/reference/isolation",
      "https://feature-sliced.design/docs/guides/tech/cross-communication",
    ],
  },

  PUBLIC_API: {
    category: "PublicApiValidator",
    title: "Public API Rule",
    description: `
Each slice (feature, entity) must expose a clear Public API through its index.ts file.

RULE: External imports from a slice MUST use the public API (@/features/name or @/entities/name).
Internal code within the same slice uses relative paths.

The Public API defines:
- What is safe to import from outside
- What will remain stable across refactorings
- What is documented and supported

Everything NOT in index.ts is considered private implementation detail and may change.
    `,
    rationale: `
Public APIs are essential because:
1. They create clear contracts between modules
2. Internal refactoring doesn't break consumers
3. You can change internal file structure without breaking imports
4. API surface area is explicit and minimized
5. Documentation focuses on the public interface only
6. Easier to deprecate and version features

Without public APIs, every internal file becomes a dependency point, making refactoring impossible.
    `,
    examples: {
      bad: `// ❌ BAD: Deep imports bypassing public API
// src/features/auth/utils/validation.ts
import { hashPassword } from '@/entities/user/lib/crypto/hash'; // Too specific!
import { UserModel } from '@/entities/user/model/user-model'; // Internal detail!

// ❌ BAD: External path used internally
// src/features/auth/model/session.ts
import { validateCredentials } from '@/features/auth'; // Use relative path internally!`,
      good: `// ✅ GOOD: Public API in index.ts
// src/entities/user/index.ts
export { User, type UserDTO } from './model';
export { createUser, updateUser } from './api';
export { hashPassword, validatePassword } from './lib';

// ✅ GOOD: External code uses public API
// src/features/auth/model.ts
import { User, hashPassword } from '@/entities/user'; // Clean!

// ✅ GOOD: Internal code uses relative imports
// src/features/auth/model/session.ts
import { validateCredentials } from '../lib/validation'; // Same slice = relative`,
    },
    references: [
      "https://feature-sliced.design/docs/reference/public-api",
      "https://feature-sliced.design/docs/guides/tech/with-nextjs",
    ],
  },

  NAMING_CONVENTIONS: {
    category: "NamingValidator",
    title: "Naming Convention Rule",
    description: `
FSD requires consistent naming with feature/entity prefixes to avoid naming collisions and clarify ownership.

NAMING RULES:
- Files: kebab-case with prefix (auth-login-form.tsx, user-profile.ts)
- Components: PascalCase with prefix (AuthLoginForm, UserProfile)
- Hooks: use-{prefix}-{name} (use-auth-login, use-user-profile)
- Types/Interfaces: {Prefix}{Name}Type (AuthUserType, UserProfileType)
- Constants: SCREAMING_SNAKE_CASE (AUTH_MAX_ATTEMPTS, USER_ROLES)

The prefix comes from the slice's config file (feature.config.json or entity.config.json).
    `,
    rationale: `
Naming conventions with prefixes:
1. Prevent naming collisions across features (two "Button" components)
2. Make it immediately clear which feature owns the code
3. Improve searchability (find all auth-related components)
4. Enable better IDE autocomplete
5. Make code reviews easier (spot misplaced code)
6. Support automated refactoring and validation

Without prefixes, you end up with generic names like "Form", "Modal", "utils" that are impossible to search.
    `,
    examples: {
      bad: `// ❌ BAD: No prefix, generic names
// src/features/auth/components/LoginForm.tsx
export const LoginForm = () => { ... }; // Missing "Auth" prefix

// src/features/auth/hooks/useLogin.ts
export const useLogin = () => { ... }; // Missing "Auth" prefix

// src/entities/user/types.ts
export type Profile = { ... } // Missing "User" prefix`,
      good: `// ✅ GOOD: Proper prefixing
// feature.config.json
{ "prefix": "auth" }

// src/features/auth/components/auth-login-form.tsx
export const AuthLoginForm = () => { ... }; // File & component prefixed

// src/features/auth/hooks/use-auth-login.ts
export const useAuthLogin = () => { ... }; // Hook prefixed

// src/entities/user/types/user-profile-type.ts
export type UserProfileType = { ... } // Type prefixed`,
    },
    references: ["https://feature-sliced.design/docs/reference/nomenclature"],
  },

  FOLDER_STRUCTURE: {
    category: "StructureValidator",
    title: "Folder Structure Rule",
    description: `
Each slice (feature, entity) must follow a consistent folder structure with required and optional segments.

REQUIRED:
- index.ts: Public API exports
- feature.config.json or entity.config.json: Slice configuration

RECOMMENDED:
- components/: React/UI components
- types/: TypeScript types and interfaces
- model/: Business logic, state management
- api/: API calls, data fetching

OPTIONAL:
- hooks/: Custom React hooks
- lib/: Utility functions specific to this slice
- ui/: Pure presentational components
- const/: Constants and enums
- schemas/: Validation schemas (Zod, Yup, etc.)

Avoid creating arbitrary folders. Use the standard segments for consistency.
    `,
    rationale: `
Standardized structure:
1. Makes navigation predictable across all features
2. New developers know where to find things
3. Reduces decision fatigue (where does this file go?)
4. Enables automated tooling and generators
5. Makes code reviews consistent
6. Supports pattern recognition and learning

Without structure standards, every feature becomes a unique snowflake that developers have to learn individually.
    `,
    examples: {
      bad: `// ❌ BAD: Inconsistent, non-standard folders
src/features/auth/
  ├── stuff/              // Vague name
  ├── helpers/            // Use lib/ instead
  ├── forms/              // Use components/
  ├── auth-types.ts       // Should be in types/
  └── no-index.ts         // Missing index.ts!`,
      good: `// ✅ GOOD: Standard FSD structure
src/features/auth/
  ├── index.ts                    // Public API (required)
  ├── feature.config.json         // Config (required)
  ├── components/                 // UI components
  │   └── auth-login-form.tsx
  ├── model/                      // Business logic
  │   └── session.ts
  ├── api/                        // API calls
  │   └── authenticate.ts
  ├── types/                      // TypeScript types
  │   └── auth-user-type.ts
  ├── hooks/                      // Custom hooks
  │   └── use-auth-session.ts
  └── const/                      // Constants
      └── auth-errors.ts`,
    },
    references: ["https://feature-sliced.design/docs/reference/segments"],
  },

  CONFIG_FILE: {
    category: "ConfigValidator",
    title: "Configuration File Rule",
    description: `
Every feature and entity must have a configuration file (feature.config.json or entity.config.json).

REQUIRED FIELDS:
- prefix: Unique identifier used for naming (e.g., "auth", "user")

OPTIONAL FIELDS (features only):
- isCrossFeature: Boolean indicating if this feature can be imported by other features

The prefix must be:
- Unique across all slices (no duplicate prefixes)
- Short and descriptive (2-8 characters recommended)
- Lowercase, no special characters

Example:
{
  "prefix": "auth",
  "isCrossFeature": false
};
    `,
    rationale: `
Configuration files:
1. Provide machine-readable metadata about slices
2. Enable automated validation and linting
3. Document the intended usage of each slice
4. Support tooling and code generation
5. Make architectural decisions explicit
6. Allow runtime configuration and feature flags

Without configs, architectural rules cannot be automatically enforced.
    `,
    examples: {
      bad: `// ❌ BAD: Missing config file
src/features/auth/
  ├── index.ts
  └── components/
      └── login-form.tsx
// NO feature.config.json!

// ❌ BAD: Invalid config
{
  "name": "auth",        // Wrong field, should be "prefix"
  "isCrossFeature": "yes" // Should be boolean, not string
}`,
      good: `// ✅ GOOD: Proper config for regular feature
// src/features/auth/feature.config.json
{
  "prefix": "auth",
  "isCrossFeature": false
};

// ✅ GOOD: Proper config for cross-feature
// src/features/ui-kit/feature.config.json
{
  "prefix": "ui",
  "isCrossFeature": true
};

// ✅ GOOD: Entity config
// src/entities/user/entity.config.json
{
  "prefix": "user"
}`,
    },
    references: ["https://feature-sliced.design/docs/reference/slices"],
  },

  CIRCULAR_DEPENDENCIES: {
    category: "CircularDependency",
    title: "Circular Dependency Prevention",
    description: `
Circular dependencies occur when two or more modules depend on each other, directly or indirectly.

Example: Feature A imports Feature B, Feature B imports Feature C, Feature C imports Feature A.

RULE: Circular dependencies are FORBIDDEN in FSD. They violate the architectural principles and cause:
- Unpredictable module initialization order
- Infinite loops in bundlers
- Testing difficulties (can't mock dependencies)
- Refactoring challenges

SOLUTIONS:
1. Extract shared logic to a lower layer (entities/ or shared/)
2. Use event-driven communication (publish/subscribe)
3. Invert dependencies using interfaces
4. Re-evaluate feature boundaries (maybe they should be one feature?)
    `,
    rationale: `
Circular dependencies are architectural violations because:
1. They break the layer hierarchy concept
2. They make code impossible to reason about
3. They prevent tree-shaking and dead code elimination
4. They indicate poor separation of concerns
5. They make testing require complex mocking setups

FSD's layer hierarchy is specifically designed to prevent circular dependencies by enforcing unidirectional data flow.
    `,
    examples: {
      bad: `// ❌ BAD: Circular dependency
// features/cart/model.ts
import { calculateShipping } from '@/features/checkout';

export function getCartTotal(cart) {
  return cart.total + calculateShipping(cart);
};

// features/checkout/model.ts
import { getCartTotal } from '@/features/cart';

export function processCheckout(cart) {
  const total = getCartTotal(cart); // Circular!
  ...
}`,
      good: `// ✅ GOOD: Extract shared logic to entity
// entities/cart/lib/calculations.ts
export function calculateTotal(cart: Cart) { ... }
export function calculateShipping(cart: Cart) { ... }

// features/cart/model.ts
import { calculateTotal } from '@/entities/cart';

export function getCartSummary(cart) {
  return { total: calculateTotal(cart) };
};

// features/checkout/model.ts
import { calculateTotal, calculateShipping } from '@/entities/cart';

export function processCheckout(cart) {
  const total = calculateTotal(cart) + calculateShipping(cart);
  ...
}`,
    },
    references: [
      "https://feature-sliced.design/docs/guides/tech/cross-communication",
    ],
  },
};

/**
 * Get relevant FSD rules based on validator names
 */
export function getRelevantRules(validatorNames: string[]): FsdRule[] {
  const rules: FsdRule[] = [];
  const ruleMap: Record<string, string> = {
    LayerValidator: "LAYER_HIERARCHY",
    CrossFeatureValidator: "CROSS_FEATURE_IMPORTS",
    PublicApiValidator: "PUBLIC_API",
    NamingValidator: "NAMING_CONVENTIONS",
    StructureValidator: "FOLDER_STRUCTURE",
    ConfigValidator: "CONFIG_FILE",
  };

  for (const validatorName of validatorNames) {
    const ruleKey = ruleMap[validatorName];
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
    if (ruleKey && FSD_RULES[ruleKey]) {
      rules.push(FSD_RULES[ruleKey]);
    }
  }

  return rules;
}

/**
 * Get rule for circular dependencies
 */
export function getCircularDependencyRule(): FsdRule {
  return FSD_RULES.CIRCULAR_DEPENDENCIES;
}

/**
 * Format rules as context for LLM
 */
export function formatRulesAsContext(rules: FsdRule[]): string {
  let context = "## FSD Architecture Rules Context\n\n";
  context +=
    "The following rules explain WHY the detected violations are problems:\n\n";

  for (const rule of rules) {
    context += `### ${rule.title}\n\n`;
    context += `**Description:**\n${rule.description}\n\n`;
    context += `**Rationale:**\n${rule.rationale}\n\n`;
    context += `**Bad Example:**\n\`\`\`typescript\n${rule.examples.bad}\n\`\`\`\n\n`;
    context += `**Good Example:**\n\`\`\`typescript\n${rule.examples.good}\n\`\`\`\n\n`;
    if (rule.references && rule.references.length > 0) {
      context += `**References:**\n`;
      for (const ref of rule.references) {
        context += `- ${ref}\n`;
      }
      context += "\n";
    }
    context += "---\n\n";
  }

  return context;
}
