import express, { type RequestHandler, Router } from "express";
import { AppError, notFound } from "../../../shared/errors.ts";
import { detectType, type PictureRepository } from "../domain/picture.ts";

export function pictureRoutes(pictures: PictureRepository, ownerOnly: RequestHandler) {
  return Router()
    .post("/", ownerOnly, express.raw({ type: ["image/*", "video/mp4"], limit: "15mb" }), async (req, res) => {
      const bytes: unknown = req.body;
      const type = Buffer.isBuffer(bytes) ? detectType(bytes) : null;
      if (!Buffer.isBuffer(bytes) || !type) throw new AppError(415, "Upload a PNG, JPG or WebP picture, or an MP4 film.");
      res.status(201).json({ picture: `/api/v1/pictures/${await pictures.add({ type, bytes })}` });
    })
    .get("/:id", async (req, res) => {
      const id = String(req.params.id);
      const picture = /^[a-f0-9]{24}$/.test(id) ? await pictures.find(id) : null;
      if (!picture) throw notFound("picture");
      // A picture never changes after it is stored, so browsers can keep it
      res.set({ "content-type": picture.type, "cache-control": "public, max-age=31536000, immutable", "accept-ranges": "bytes" });
      // Safari only plays a film if it can ask for it in parts
      const size = picture.bytes.length, ranges = req.range(size);
      if (ranges === -1) return void res.status(416).set("content-range", `bytes */${size}`).end();
      const part = Array.isArray(ranges) && ranges.type === "bytes" && ranges.length === 1 ? ranges[0] : undefined;
      if (!part) return void res.send(picture.bytes);
      res.status(206).set("content-range", `bytes ${part.start}-${part.end}/${size}`).send(picture.bytes.subarray(part.start, part.end + 1));
    });
}
