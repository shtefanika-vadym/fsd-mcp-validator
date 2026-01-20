export type FeatureConfig = {
  prefix: string;
  isCrossFeature?: boolean;
};

export type Feature = {
  name: string;
  type: "feature" | "entity";
  path: string;
  config: FeatureConfig;
  publicApi: string[];
  hasUsageDoc: boolean;
};
