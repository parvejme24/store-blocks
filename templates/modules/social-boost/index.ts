import { socialRouter } from "./social.routes.js";
import { BackendModule } from "../../shared/index.js";

export const basePath = "/api/social";
export const router = socialRouter;

const socialBoostModule: BackendModule = {
  basePath,
  router
};

export default socialBoostModule;

