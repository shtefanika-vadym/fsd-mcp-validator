export type LayerName =
  | "app"
  | "pages"
  | "widgets"
  | "features"
  | "entities"
  | "shared";

export type Layer = {
  name: LayerName;
  level: number;
  path: string;
  slices: string[];
};

export const LAYER_HIERARCHY: Record<LayerName, number> = {
  app: 5,
  pages: 4,
  widgets: 3,
  features: 2,
  entities: 1,
  shared: 0,
};

export function canLayerImportFrom(from: LayerName, to: LayerName): boolean {
  return LAYER_HIERARCHY[from] >= LAYER_HIERARCHY[to];
}
