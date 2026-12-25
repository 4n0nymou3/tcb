export function randomizeCase(str) {
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    out += Math.random() < 0.5 ? ch.toUpperCase() : ch.toLowerCase();
  }
  return out;
}

const ROUTING_COUNTRY_CODES = ['ir', 'cn', 'ru'];
const BLOCK_RULE_CODES = ['ads', 'porn', 'malware', 'phishing', 'cryptominers'];
const SANCTION_RULE_CODES = ['openai', 'googleai', 'anthropic', 'xai', 'microsoft', 'oracle', 'docker', 'adobe', 'epicgames', 'intel', 'amd', 'nvidia', 'asus', 'hp', 'lenovo'];

export function resolveSelectedCountries(routingCountries) {
  const selected = ROUTING_COUNTRY_CODES.filter(c => routingCountries && routingCountries[c]);
  return selected.length ? selected : ['ir'];
}

export function resolveSelectedBlockRules(blockRules) {
  return BLOCK_RULE_CODES.filter(c => blockRules && blockRules[c]);
}

export function resolveSelectedSanctionRules(sanctionBypass) {
  return SANCTION_RULE_CODES.filter(c => sanctionBypass && sanctionBypass[c]);
}

function isPlainIPv4(value) {
  const m = value.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d{1,2}))?$/);
  if (!m) return false;
  for (let i = 1; i <= 4; i++) {
    if (Number(m[i]) > 255) return false;
  }
  if (m[5] !== undefined && Number(m[5]) > 32) return false;
  return true;
}

function isPlainIPv6(value) {
  const bracketed = value.match(/^\[([0-9A-Fa-f:]+)\](?:\/(\d{1,3}))?$/);
  const plain = value.match(/^([0-9A-Fa-f:]+)(?:\/(\d{1,3}))?$/);
  const m = bracketed || plain;
  if (!m) return null;
  const addr = m[1];
  const prefix = m[2];
  if (!addr.includes(':')) return null;
  const groups = addr.split(':');
  if (groups.length < 3 || groups.length > 8) return null;
  if ((addr.match(/::/g) || []).length > 1) return null;
  if (groups.some(g => g !== '' && !/^[0-9A-Fa-f]{1,4}$/.test(g))) return null;
  if (prefix !== undefined && Number(prefix) > 128) return null;
  return addr + (prefix !== undefined ? '/' + prefix : '');
}

function looksLikeIPv4Shape(value) {
  return /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}(?:\/\d{1,2})?$/.test(value);
}

function isPlainDomain(value) {
  return /^[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/.test(value);
}

const HOSTNAME_RE = /^(?=.{1,253}$)(?:[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/;
const UUID_RE = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

export function isValidHostname(value) {
  return HOSTNAME_RE.test(String(value || ''));
}

export function isValidUuid(value) {
  return UUID_RE.test(String(value || ''));
}

function isStrictIPv4(value) {
  const parts = value.split('.');
  return parts.length === 4 && parts.every(p => /^\d{1,3}$/.test(p) && Number(p) <= 255);
}

function isStrictIPv6(value) {
  if (!/^[0-9A-Fa-f:.]+$/.test(value) || !value.includes(':')) return false;
  try {
    new URL('http://[' + value + ']/');
    return true;
  } catch (e) {
    return false;
  }
}

export function parseServerAddresses(raw) {
  const addresses = [];
  const seen = new Set();
  const lines = String(raw || '').split('\n').map(s => s.trim()).filter(Boolean);
  for (const line of lines) {
    const bracketed = line.match(/^\[([^\[\]]+)\]$/);
    const value = bracketed ? bracketed[1] : line;
    let valid;
    if (value.includes(':')) valid = isStrictIPv6(value);
    else if (/^[0-9.]+$/.test(value)) valid = isStrictIPv4(value);
    else valid = !bracketed && isValidHostname(value);
    if (!valid) return { addresses: [], invalid: line };
    const key = value.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      addresses.push(value);
    }
  }
  return { addresses, invalid: '' };
}

export function parseCustomRuleList(raw) {
  const lines = String(raw || '').split('\n').map(s => s.trim()).filter(Boolean);
  const domains = [];
  const ips = [];
  const seenDomains = new Set();
  const seenIps = new Set();
  lines.forEach(line => {
    const ipv6 = isPlainIPv6(line);
    if (ipv6) {
      if (!seenIps.has(ipv6)) { seenIps.add(ipv6); ips.push(ipv6); }
      return;
    }
    if (isPlainIPv4(line)) {
      if (!seenIps.has(line)) { seenIps.add(line); ips.push(line); }
      return;
    }
    if (looksLikeIPv4Shape(line)) return;
    if (isPlainDomain(line)) {
      const normalized = line.toLowerCase();
      if (!seenDomains.has(normalized)) { seenDomains.add(normalized); domains.push(normalized); }
      return;
    }
  });
  return { domains, ips };
}

export function durationToSeconds(value, fallbackSeconds) {
  const match = typeof value === 'string' ? value.trim().match(/^([1-9][0-9]*)(m|s)$/) : null;
  if (!match) return fallbackSeconds;
  const amount = parseInt(match[1]);
  return match[2] === 'm' ? amount * 60 : amount;
}

export function resolveModeLabel(echEnable, fragEnable) {
  return echEnable ? 'ECH' : (fragEnable ? 'Fragment' : 'Normal');
}

export function resolveTransportLabel(transport) {
  return transport === 'xhttp' ? 'XHTTP' : 'WS';
}

export function resolveDeployLabel(deployTarget) {
  return deployTarget === 'pages' ? 'P' : 'W';
}

export function resolveAutoNameSuffix(transport, echEnable, fragEnable, deployTarget) {
  return [resolveTransportLabel(transport), resolveModeLabel(echEnable, fragEnable), resolveDeployLabel(deployTarget)].join('_');
}

export function resolveTcbLabel(jsonName, echEnable, fragEnable, customDomainUsed, transport, deployTarget) {
  const base = jsonName || `👽 TCB ${resolveTransportLabel(transport)} ${resolveModeLabel(echEnable, fragEnable)} ${resolveDeployLabel(deployTarget)} 🚀`;
  return base + (customDomainUsed ? ' 🌐' : '');
}

export function resolveAddressKind(addr) {
  const value = String(addr || '');
  if (value.includes(':')) return 'IPv6';
  if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(value)) return 'IPv4';
  return 'Domain';
}

export function buildAddressLabels(addrs) {
  const counters = {};
  return addrs.map(addr => {
    const kind = resolveAddressKind(addr);
    counters[kind] = (counters[kind] || 0) + 1;
    return kind + '_' + counters[kind];
  });
}

export function resolveNodeName(opts) {
  const { protocol, transport, tls, port, ech, deployTarget, customHost, addrLabel, fp } = opts;
  const parts = ['TCB', protocol, resolveTransportLabel(transport), (tls ? 'TLS' : 'NoTLS') + port];
  if (tls && ech) parts.push('ECH');
  parts.push(resolveDeployLabel(deployTarget));
  if (customHost) parts.push('CD');
  parts.push(addrLabel);
  if (tls && fp) parts.push(fp);
  return parts.join('-');
}

const LAN_AUTH_MAX_BYTES = 255;

function lanAuthHasControlChars(value) {
  return /[\u0000-\u001f\u007f]/.test(value);
}

function lanAuthByteLength(value) {
  return new TextEncoder().encode(value).length;
}

export function validateLanAuth(lanAccess, lanUsername, lanPassword) {
  if (!lanAccess) return null;
  const user = typeof lanUsername === 'string' ? lanUsername : '';
  const pass = typeof lanPassword === 'string' ? lanPassword : '';
  if (user === '' && pass === '') return null;
  if (user === '' || pass === '') return 'toast.lanAuthIncomplete';
  if (user.includes(':')) return 'toast.lanAuthUserColon';
  if (lanAuthHasControlChars(user) || lanAuthHasControlChars(pass)) return 'toast.lanAuthControlChars';
  if (lanAuthByteLength(user) > LAN_AUTH_MAX_BYTES || lanAuthByteLength(pass) > LAN_AUTH_MAX_BYTES) return 'toast.lanAuthTooLong';
  return null;
}

export function resolveLanAuth(lanAccess, lanUsername, lanPassword) {
  const errorKey = validateLanAuth(lanAccess, lanUsername, lanPassword);
  if (errorKey) throw new Error(errorKey);
  if (!lanAccess || !lanUsername) return null;
  return { username: lanUsername, password: lanPassword };
}

export const LOG_LEVELS = ['debug', 'info', 'warning', 'error', 'none'];

export function resolveLogLevel(value) {
  return LOG_LEVELS.includes(value) ? value : 'warning';
}

export const DEFAULT_RULES_OWNER = 'FDeghy';

export function parseRulesRepo(value) {
  const match = String(value || '').trim().match(/^(?:https?:\/\/)?(?:www\.)?github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\/Iran-(?:v2ray|sing-box|clash)-rules(?:\.git)?(?:[\/?#]\S*)?$/i);
  return match ? match[1] : null;
}