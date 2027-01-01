/** The switch from web/.env. */
export const dataSource: "static" | "api" = import.meta.env.VITE_DATA_SOURCE === "api" ? "api" : "static";
export const API = "/api/v1";
