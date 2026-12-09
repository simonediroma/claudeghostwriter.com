// Generates the private key for OAUTH_JWK (EC P-256, JWK). Usage: node edge/genkey.mjs | npx wrangler secret put OAUTH_JWK
const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
const { kty, crv, x, y, d } = await crypto.subtle.exportKey("jwk", k.privateKey);
process.stdout.write(JSON.stringify({ kty, crv, x, y, d }));
