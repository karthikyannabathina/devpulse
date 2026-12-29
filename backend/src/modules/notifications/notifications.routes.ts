import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { list } from "./notifications.controller.js";

const notificationsRouter = Router();
notificationsRouter.use(requireAuth);

notificationsRouter.get("/", list);

export default notificationsRouter;