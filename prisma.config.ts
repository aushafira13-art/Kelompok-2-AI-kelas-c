import { definePrismaConfig } from "prisma/config";

export default definePrismaConfig({
  orm: {
    datasource: {
      provider: "sqlite",
      url: "file:./dev.db",
    },
    adapter: {
      name: "prisma-client-js",
    },
    family: {
      name: "sqlite",
    },
    target: {
      name: "lib",
    },
  },
});
