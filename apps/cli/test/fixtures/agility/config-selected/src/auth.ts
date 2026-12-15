import config from "./config.js";

const alg = config.get("JWT_ALGORITHM");
export const signer = makeSigner(alg);
