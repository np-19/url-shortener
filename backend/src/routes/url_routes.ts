import { Router } from "express";
import {
  checkAliasAvailabilityController,
  createUrlController,
  deleteUrlController,
  flushAnalyticsStreamController,
  getAnalyticsController,
  getLinkAnalyticsController,
  getMyUrlsController,
  rebuildCuckooFilterController,
  updateUrlController,
} from "../controllers/url_controller.js";
import { wrapAsync } from "../utils/wrapAsync.js";
import { authenticate } from "../middlewares/auth.js";

const router = Router();

router.route("/create").post(authenticate, wrapAsync(createUrlController));

router
  .route("/urls/:shortId")
  .patch(authenticate, wrapAsync(updateUrlController))
  .delete(authenticate, wrapAsync(deleteUrlController));

router.route("/my-urls").get(authenticate, wrapAsync(getMyUrlsController));

router.route("/analytics").get(authenticate, wrapAsync(getAnalyticsController));

// Operational / Cron endpoints: strictly authorized via CRON_SECRET inside controllers.
// Support both GET (Vercel Cron) and POST (manual ops triggers).
router
  .route("/analytics/flush")
  .get(wrapAsync(flushAnalyticsStreamController))
  .post(wrapAsync(flushAnalyticsStreamController));

router
  .route("/cuckoo/rebuild")
  .get(wrapAsync(rebuildCuckooFilterController))
  .post(wrapAsync(rebuildCuckooFilterController));

router
  .route("/analytics/:shortId")
  .get(authenticate, wrapAsync(getLinkAnalyticsController));

router.route("/check-alias").get(wrapAsync(checkAliasAvailabilityController));

export default router;
