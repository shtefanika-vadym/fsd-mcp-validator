export type EntityConfig = {
  prefix: string;
};

export type Entity = {
  name: string;
  path: string;
  config: EntityConfig;
  publicApi: string[];
};
