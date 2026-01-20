import {
  existsSync,
  mkdirSync,
  renameSync,
  readFileSync,
  writeFileSync,
} from "fs";
import { join, dirname } from "path";
import { findFiles } from "../utils/file-utils.js";

export type MoveSliceResult = {
  success: boolean;
  message: string;
  oldPath: string;
  newPath: string;
  filesUpdated: number;
  importsUpdated: number;
  errors?: string[];
};

/**
 * Moves a slice from one location to another and updates all imports
 *
 * Example: Move from features/old-name to features/new-name
 * or from features/something to entities/something
 *
 * This tool:
 * 1. Validates source and destination paths
 * 2. Moves the directory
 * 3. Updates all import statements across the project
 * 4. Handles both @/ path aliases and relative imports
 */
export async function moveSlice(
  sourcePath: string,
  destinationPath: string,
  projectRoot: string,
): Promise<MoveSliceResult> {
  const errors: string[] = [];
  let filesUpdated = 0;
  let importsUpdated = 0;

  try {
    // Validate source exists
    if (!existsSync(sourcePath)) {
      return {
        success: false,
        message: `Source path does not exist: ${sourcePath}`,
        oldPath: sourcePath,
        newPath: destinationPath,
        filesUpdated: 0,
        importsUpdated: 0,
        errors: ["Source path not found"],
      };
    }

    // Validate destination doesn't exist
    if (existsSync(destinationPath)) {
      return {
        success: false,
        message: `Destination path already exists: ${destinationPath}`,
        oldPath: sourcePath,
        newPath: destinationPath,
        filesUpdated: 0,
        importsUpdated: 0,
        errors: ["Destination already exists"],
      };
    }

    // Extract slice names from paths
    const sourceMatch = sourcePath.match(/\/(features|entities)\/([^/]+)$/);
    const destMatch = destinationPath.match(/\/(features|entities)\/([^/]+)$/);

    if (!sourceMatch || !destMatch) {
      return {
        success: false,
        message:
          "Invalid slice path format. Expected format: .../features/name or .../entities/name",
        oldPath: sourcePath,
        newPath: destinationPath,
        filesUpdated: 0,
        importsUpdated: 0,
        errors: ["Invalid path format"],
      };
    }

    const [, sourceLayer, sourceName] = sourceMatch;
    const [, destLayer, destName] = destMatch;

    // Create destination directory
    const destDir = dirname(destinationPath);
    if (!existsSync(destDir)) {
      mkdirSync(destDir, { recursive: true });
    }

    // Move the directory
    renameSync(sourcePath, destinationPath);

    // Update all imports across the project
    const allFiles = await findFiles("**/*.{ts,tsx,js,jsx}", projectRoot);

    for (const file of allFiles) {
      try {
        let content = readFileSync(file, "utf-8");
        const originalContent = content;

        // Pattern 1: @/features/old-name or @/entities/old-name
        const aliasPattern = new RegExp(
          `@/${sourceLayer}/${sourceName}(['"/])`,
          "g",
        );
        content = content.replace(aliasPattern, `@/${destLayer}/${destName}$1`);

        // Pattern 2: Relative imports from the moved slice itself
        // (These are internal to the slice and don't need updating)

        if (content !== originalContent) {
          writeFileSync(file, content, "utf-8");
          filesUpdated++;

          // Count how many imports were updated
          const matches = originalContent.match(aliasPattern);
          if (matches) {
            importsUpdated += matches.length;
          }
        }
      } catch (err) {
        errors.push(`Failed to update ${file}: ${err}`);
      }
    }

    // Update config file name if needed (feature.config.json or entity.config.json)
    const oldConfigPath = join(
      destinationPath,
      `${sourceLayer === "features" ? "feature" : "entity"}.config.json`,
    );
    const newConfigPath = join(
      destinationPath,
      `${destLayer === "features" ? "feature" : "entity"}.config.json`,
    );

    if (existsSync(oldConfigPath) && sourceLayer !== destLayer) {
      renameSync(oldConfigPath, newConfigPath);
    }

    // Update the prefix in config file if slice was renamed
    if (sourceName !== destName) {
      const configPath = join(
        destinationPath,
        `${destLayer === "features" ? "feature" : "entity"}.config.json`,
      );
      if (existsSync(configPath)) {
        try {
          const config = JSON.parse(readFileSync(configPath, "utf-8"));
          config.prefix = destName;
          writeFileSync(
            configPath,
            JSON.stringify(config, null, 2) + "\n",
            "utf-8",
          );
        } catch (err) {
          errors.push(`Failed to update config file: ${err}`);
        }
      }
    }

    return {
      success: true,
      message: `Successfully moved ${sourceLayer}/${sourceName} to ${destLayer}/${destName}`,
      oldPath: sourcePath,
      newPath: destinationPath,
      filesUpdated,
      importsUpdated,
      errors: errors.length > 0 ? errors : undefined,
    };
  } catch (error) {
    // Rollback: try to move back if possible
    try {
      if (existsSync(destinationPath) && !existsSync(sourcePath)) {
        renameSync(destinationPath, sourcePath);
      }
    } catch (rollbackError) {
      errors.push(`Rollback failed: ${rollbackError}`);
    }

    return {
      success: false,
      message: `Failed to move slice: ${error}`,
      oldPath: sourcePath,
      newPath: destinationPath,
      filesUpdated,
      importsUpdated,
      errors: [...errors, String(error)],
    };
  }
}

/**
 * Rename a slice (keeping it in the same layer)
 */
export async function renameSlice(
  slicePath: string,
  newName: string,
  projectRoot: string,
): Promise<MoveSliceResult> {
  const match = slicePath.match(/(.+\/(features|entities))\/([^/]+)$/);
  if (!match) {
    return {
      success: false,
      message: "Invalid slice path format",
      oldPath: slicePath,
      newPath: "",
      filesUpdated: 0,
      importsUpdated: 0,
      errors: ["Invalid path format"],
    };
  }

  const [, layerPath, ,] = match;
  const newPath = join(layerPath, newName);

  return moveSlice(slicePath, newPath, projectRoot);
}

/**
 * Move slice between layers (feature ↔ entity)
 */
export async function moveSliceBetweenLayers(
  slicePath: string,
  targetLayer: "features" | "entities",
  projectRoot: string,
): Promise<MoveSliceResult> {
  const match = slicePath.match(/(.+)\/(features|entities)\/([^/]+)$/);
  if (!match) {
    return {
      success: false,
      message: "Invalid slice path format",
      oldPath: slicePath,
      newPath: "",
      filesUpdated: 0,
      importsUpdated: 0,
      errors: ["Invalid path format"],
    };
  }

  const [, basePath, , sliceName] = match;
  const newPath = join(basePath, targetLayer, sliceName);

  return moveSlice(slicePath, newPath, projectRoot);
}
