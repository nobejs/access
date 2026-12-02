const securityHeadersEnabled = () =>
  process.env.SECURITY_HEADERS_ENABLED === "true";

const envValue = (name) => (process.env[name] || "").trim();

const parseCsp = (value) =>
  Object.fromEntries(
    value
      .split(";")
      .map((directive) => directive.trim().split(/\s+/))
      .filter(([name]) => name)
      .map(([name, ...sources]) => [name, sources])
  );

// Fail at startup on a typo; helmet would otherwise return 500 on every request
const allowedValue = (name, allowed) => {
  const value = envValue(name);
  if (value && !allowed.includes(value)) {
    throw new Error(`${name} must be one of: ${allowed.join(", ")}`);
  }
  return value;
};

const hstsMaxAge = () => {
  const value = envValue("SECURITY_HEADERS_HSTS_MAX_AGE");
  if (!value) return 31536000;
  return parseInt(value, 10);
};

const securityHeadersOptions = () => {
  const csp = envValue("SECURITY_HEADERS_CSP");
  const coop = allowedValue("SECURITY_HEADERS_COOP", [
    "same-origin",
    "same-origin-allow-popups",
    "unsafe-none",
  ]);
  const coep = allowedValue("SECURITY_HEADERS_COEP", [
    "require-corp",
    "credentialless",
    "unsafe-none",
  ]);
  const corp =
    allowedValue("SECURITY_HEADERS_CORP", [
      "cross-origin",
      "same-site",
      "same-origin",
    ]) || "cross-origin";
  const frameOptions =
    allowedValue("SECURITY_HEADERS_FRAME_OPTIONS", ["sameorigin", "deny"]) ||
    "sameorigin";

  const cspOptions = csp
    ? { useDefaults: false, directives: parseCsp(csp) }
    : false;
  if (cspOptions) {
    try {
      require("helmet").contentSecurityPolicy(cspOptions);
    } catch (error) {
      throw new Error(`SECURITY_HEADERS_CSP is invalid: ${error.message}`);
    }
  }

  return {
    global: true,
    contentSecurityPolicy: cspOptions,
    crossOriginOpenerPolicy: coop ? { policy: coop } : false,
    crossOriginEmbedderPolicy: coep ? { policy: coep } : false,
    crossOriginResourcePolicy: { policy: corp },
    frameguard: { action: frameOptions },
    strictTransportSecurity: {
      maxAge: hstsMaxAge(),
      includeSubDomains:
        envValue("SECURITY_HEADERS_HSTS_INCLUDE_SUBDOMAINS") === "true",
    },
  };
};

module.exports = { securityHeadersEnabled, securityHeadersOptions };
