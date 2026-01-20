export function isKebabCase(str: string): boolean {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(str);
}

export function isPascalCase(str: string): boolean {
  return /^[A-Z][a-zA-Z0-9]*$/.test(str);
}

export function hasPrefixInKebabCase(
  fileName: string,
  prefix: string,
): boolean {
  const kebabPrefix = toKebabCase(prefix);
  return fileName.startsWith(`${kebabPrefix}-`);
}

export function hasPrefixInPascalCase(
  componentName: string,
  prefix: string,
): boolean {
  const pascalPrefix = toPascalCase(prefix);
  return componentName.startsWith(pascalPrefix);
}

export function toKebabCase(str: string): string {
  return str
    .replace(/([a-z])([A-Z])/g, "$1-$2")
    .replace(/[\s_]+/g, "-")
    .toLowerCase();
}

export function toPascalCase(str: string): string {
  return str
    .split(/[-_\s]/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join("");
}

export function isHookFile(fileName: string): boolean {
  return (
    fileName.startsWith("use-") &&
    !fileName.includes(".test.") &&
    !fileName.includes(".spec.")
  );
}

export function isComponentFile(fileName: string): boolean {
  return (
    fileName.endsWith(".tsx") &&
    !fileName.includes(".test.") &&
    !fileName.includes(".spec.")
  );
}

export function isTypeFile(fileName: string): boolean {
  const fileNameWithoutExt = fileName.replace(/\.(ts|tsx)$/, "");
  return (
    fileNameWithoutExt.endsWith("-type") ||
    fileNameWithoutExt.endsWith("-config")
  );
}

export function hasTypeSuffix(typeName: string): boolean {
  return typeName.endsWith("Type") || typeName.endsWith("Config");
}

// Common acronyms that should remain all caps
const ACRONYMS = ["AI", "CAI", "PBX", "FSX", "API", "URL", "HTTP", "HTTPS"];

export function preserveAcronyms(str: string): string {
  let result = str;
  for (const acronym of ACRONYMS) {
    const regex = new RegExp(acronym, "gi");
    result = result.replace(regex, acronym);
  }
  return result;
}
