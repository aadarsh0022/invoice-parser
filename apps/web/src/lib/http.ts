import { NextResponse } from "next/server";
import { ZodError, type z, type ZodTypeAny } from "zod";
import { HttpError } from "./tenant";

/**
 * Wraps a route handler so thrown HttpErrors (401/403/404/409...) and
 * validation errors become proper JSON responses instead of generic 500s.
 * Unexpected errors are logged and returned without internal details.
 */
export function route<Req extends Request, Ctx>(handler: (req: Req, ctx: Ctx) => Promise<Response>) {
  return async (req: Req, ctx: Ctx): Promise<Response> => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      if (err instanceof HttpError) {
        return NextResponse.json({ error: err.message }, { status: err.status });
      }
      if (err instanceof ZodError) {
        const first = err.issues[0];
        const message = first ? `${first.path.join(".") || "body"}: ${first.message}` : "Invalid request";
        return NextResponse.json({ error: message }, { status: 400 });
      }
      console.error("[api] unhandled error", err);
      return NextResponse.json({ error: "Something went wrong" }, { status: 500 });
    }
  };
}

/** Parses and validates a JSON body; malformed JSON is a 400, not a 500. */
export async function readJson<S extends ZodTypeAny>(req: Request, schema: S): Promise<z.output<S>> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new HttpError(400, "Request body must be valid JSON");
  }
  return schema.parse(body);
}

/** The app's public base URL, for redirects handed to third parties (Stripe). */
export function appUrl(req: Request): string {
  const configured = process.env.APP_URL?.replace(/\/+$/, "");
  return configured || new URL(req.url).origin;
}
