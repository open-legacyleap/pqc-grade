import { generateKeyPairSync } from "node:crypto";

export const testKey = generateKeyPairSync("ec", { namedCurve: "P-256" });
