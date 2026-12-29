import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { create, list, getOne, update, remove } from "./monitors.controller.js";

const monitorsRouter = Router();

// All monitor endpoints require a valid access token
monitorsRouter.use(requireAuth);

monitorsRouter.post("/", create);
monitorsRouter.get("/", list);
monitorsRouter.get("/:id", getOne);
monitorsRouter.patch("/:id", update);
monitorsRouter.delete("/:id", remove);

export default monitorsRouter;