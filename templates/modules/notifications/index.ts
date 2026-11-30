import { notificationsRouter } from "./notifications.routes.js";
import { BackendModule } from "../../shared/index.js";

export const basePath = "/api/notifications";
export const router = notificationsRouter;

const notificationsModule: BackendModule = {
  basePath,
  router
};

export default notificationsModule;
