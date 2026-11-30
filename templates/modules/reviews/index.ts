import { reviewsRouter } from "./reviews.routes.js";
import { BackendModule } from "../../shared/index.js";

export const basePath = "/api/reviews";
export const router = reviewsRouter;

const reviewsModule: BackendModule = {
  basePath,
  router
};

export default reviewsModule;

