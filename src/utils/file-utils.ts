import { readFile, stat } from "fs/promises";
import { glob } from "glob";
import { join, relative } from "path";

export async function readFileContent(filePath: string): Promise<string> {
  try {
    return await readFile(filePath, "utf-8");
  } catch (error) {
    throw new Error(`Failed to read file ${filePath}: ${error}`);
  }
}

export async function fileExists(filePath: string): Promise<boolean> {
  try {
    await stat(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function findFiles(
  pattern: string,
  cwd: string,
): Promise<string[]> {
  try {
    return await glob(pattern, { cwd, absolute: true });
  } catch (error) {
    throw new Error(`Failed to find files with pattern ${pattern}: ${error}`);
  }
}

export function getRelativePath(from: string, to: string): string {
  return relative(from, to);
}

export function joinPaths(...paths: string[]): string {
  return join(...paths);
}
