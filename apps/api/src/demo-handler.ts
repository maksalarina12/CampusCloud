import type { Request, Response } from "express";
import { demoContext } from "./demo-context.js";

let context: ReturnType<typeof demoContext> | undefined;
export default async function handler(req: Request, res: Response) {
  try {
    context ??= demoContext().catch((error) => {
      context = undefined;
      throw error;
    });
    const { app } = await context;
    app(req, res);
  } catch {
    res.status(503).json({
      error: {
        code: "DEMO_STARTUP",
        message: "Preview sedang menyiapkan database. Coba lagi sebentar.",
      },
    });
  }
}
