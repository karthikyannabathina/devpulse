import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { list, getOne, acknowledge, resolve } from "./incidents.controller.js";

const incidentsRouter = Router();

// All incident endpoints require a valid access token
incidentsRouter.use(requireAuth);

incidentsRouter.get("/", list);
incidentsRouter.get("/:id", getOne);
incidentsRouter.patch("/:id/acknowledge", acknowledge);
incidentsRouter.patch("/:id/resolve", resolve);

export default incidentsRouter;