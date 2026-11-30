import { settingsRouter } from "./settings.routes.js";
import { BackendModule } from "../../shared/index.js";

export const basePath = "/api/settings";
export const router = settingsRouter;

const settingsModule: BackendModule = {
  basePath,
  router
};

export default settingsModule;

