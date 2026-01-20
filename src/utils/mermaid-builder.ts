/**
 * Mermaid Diagram Builder
 *
 * A utility class for building Mermaid diagrams safely and cleanly.
 * Handles node sanitization, styling, and edge rendering.
 */

type NodeStyle = "default" | "error" | "feature" | "entity";

interface GraphNode {
  id: string;
  label: string;
  style?: NodeStyle;
}

interface GraphEdge {
  from: string;
  to: string;
  label?: string;
  type?: "solid" | "dotted";
}

export class MermaidBuilder {
  private nodes: Map<string, GraphNode> = new Map();
  private edges: GraphEdge[] = [];
  private direction: "TD" | "LR";

  constructor(direction: "TD" | "LR" = "TD") {
    this.direction = direction;
  }

  /**
   * Adds a node safely, sanitizing the ID automatically.
   */
  addNode(id: string, label: string, style: NodeStyle = "default"): string {
    const safeId = this.sanitize(id);
    this.nodes.set(safeId, { id: safeId, label, style });
    return safeId;
  }

  /**
   * Adds a connection between two nodes.
   */
  connect(
    fromId: string,
    toId: string,
    label?: string,
    isCircular: boolean = false,
  ): void {
    this.edges.push({
      from: this.sanitize(fromId),
      to: this.sanitize(toId),
      label,
      type: isCircular ? "dotted" : "solid",
    });
  }

  /**
   * Generates the final Mermaid syntax string.
   */
  build(): string {
    let output = `graph ${this.direction}\n`;

    // 1. Render Edges first (defines structure)
    for (const edge of this.edges) {
      const arrow = edge.type === "dotted" ? "-.->" : "-->";
      const label = edge.label ? `|${edge.label}|` : "";
      output += `  ${edge.from} ${arrow}${label} ${edge.to}\n`;
    }

    // 2. Explicitly label nodes to handle special characters in display names
    for (const node of this.nodes.values()) {
      output += `  ${node.id}["${node.label}"]\n`;
    }

    // 3. Apply Styles
    // Colors: Red for error, Green for feature, Blue for entity
    const styles: Record<NodeStyle, string> = {
      default: "",
      error: "fill:#f44336,stroke:#c62828,color:#fff",
      feature: "fill:#4CAF50,stroke:#2E7D32,color:#fff",
      entity: "fill:#2196F3,stroke:#1565C0,color:#fff",
    };

    for (const node of this.nodes.values()) {
      if (node.style && node.style !== "default") {
        output += `  style ${node.id} ${styles[node.style]}\n`;
      }
    }

    return `\`\`\`mermaid\n${output}\`\`\`\n`;
  }

  /**
   * Sanitizes a string to make it a valid Mermaid node ID.
   * Replaces special characters with underscores.
   */
  private sanitize(str: string): string {
    // Replaces slashes, dots, dashes, and other special chars with underscores
    return str.replace(/[^a-zA-Z0-9]/g, "_");
  }

  /**
   * Clears all nodes and edges (useful for reusing the builder)
   */
  clear(): void {
    this.nodes.clear();
    this.edges = [];
  }
}

/**
 * Helper function to quickly build a simple dependency graph
 */
export function buildDependencyMermaid(
  nodes: Array<{
    id: string;
    label: string;
    type: "feature" | "entity";
    isCircular?: boolean;
  }>,
  edges: Array<{ from: string; to: string; isCircular?: boolean }>,
  direction: "TD" | "LR" = "TD",
): string {
  const builder = new MermaidBuilder(direction);

  // Add all nodes
  for (const node of nodes) {
    const style = node.isCircular ? "error" : node.type;
    builder.addNode(node.id, node.label, style);
  }

  // Add all edges
  for (const edge of edges) {
    builder.connect(edge.from, edge.to, undefined, edge.isCircular || false);
  }

  return builder.build();
}

/**
 * Helper function to build a circular dependency diagram
 */
export function buildCircularDependencyMermaid(cyclePath: string[]): string {
  const builder = new MermaidBuilder("LR");

  for (let i = 0; i < cyclePath.length; i++) {
    const current = cyclePath[i];
    const next = cyclePath[(i + 1) % cyclePath.length];

    builder.addNode(current, current, "error");
    builder.addNode(next, next, "error");
    builder.connect(current, next, "depends on", false);
  }

  return builder.build();
}
