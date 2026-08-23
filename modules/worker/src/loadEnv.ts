import { resolve } from "path";
import { config } from "dotenv";

// npm runs workspace scripts with cwd set to the package directory, not the
// repo root, so dotenv's default cwd-based lookup misses the root .env.
// Resolve it from this file's own location instead, which is stable
// regardless of how the worker gets started.
config({ path: resolve(__dirname, "../../../.env") });
