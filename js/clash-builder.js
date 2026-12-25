import { randomizeCase, resolveSelectedCountries, resolveSelectedBlockRules, resolveSelectedSanctionRules, durationToSeconds, resolveTcbLabel, resolveLanAuth, resolveLogLevel, buildAddressLabels, resolveNodeName, DEFAULT_RULES_OWNER } from './proxy-utils.js';

const CLASH_COUNTRY_RULES = {
  ir: {
    geosite: { path: './ruleset/geosite-ir.txt', url: 'https://raw.githubusercontent.com/FDeghy/Iran-clash-rules/release/ir.txt', format: 'text', behavior: 'domain' },
    geoip: { path: './ruleset/geoip-ir.txt', url: 'https://raw.githubusercontent.com/FDeghy/Iran-clash-rules/release/ircidr.txt', format: 'text', behavior: 'ipcidr' }
  },
  cn: {
    geosite: { path: './ruleset/geosite-cn.yaml', url: 'https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/cn.yaml', format: 'yaml', behavior: 'domain' },
    geoip: { path: './ruleset/geoip-cn.yaml', url: 'https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geoip/cn.yaml', format: 'yaml', behavior: 'ipcidr' }
  },
  ru: {
    geosite: { path: './ruleset/geosite-ru.yaml', url: 'https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/category-ru.yaml', format: 'yaml', behavior: 'domain' },
    geoip: { path: './ruleset/geoip-ru.yaml', url: 'https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geoip/ru.yaml', format: 'yaml', behavior: 'ipcidr' }
  }
};

const CLASH_BLOCK_RULES = {
  ads: [
    { name: 'category-ads-all', behavior: 'domain', path: './ruleset/category-ads-all.txt', url: 'https://raw.githubusercontent.com/FDeghy/Iran-clash-rules/release/category-ads-all.txt' }
  ],
  porn: [
    { name: 'nsfw', behavior: 'domain', path: './ruleset/nsfw.txt', url: 'https://raw.githubusercontent.com/FDeghy/Iran-clash-rules/release/nsfw.txt' }
  ],
  malware: [
    { name: 'malware', behavior: 'domain', path: './ruleset/malware.txt', url: 'https://raw.githubusercontent.com/FDeghy/Iran-clash-rules/release/malware.txt' },
    { name: 'malware-cidr', behavior: 'ipcidr', path: './ruleset/malware-cidr.txt', url: 'https://raw.githubusercontent.com/FDeghy/Iran-clash-rules/release/malware-ip.txt' }
  ],
  phishing: [
    { name: 'phishing', behavior: 'domain', path: './ruleset/phishing.txt', url: 'https://raw.githubusercontent.com/FDeghy/Iran-clash-rules/release/phishing.txt' },
    { name: 'phishing-cidr', behavior: 'ipcidr', path: './ruleset/phishing-cidr.txt', url: 'https://raw.githubusercontent.com/FDeghy/Iran-clash-rules/release/phishing-ip.txt' }
  ],
  cryptominers: [
    { name: 'cryptominers', behavior: 'domain', path: './ruleset/cryptominers.txt', url: 'https://raw.githubusercontent.com/FDeghy/Iran-clash-rules/release/cryptominers.txt' }
  ]
};

const CLASH_SANCTION_NAMES = {
  openai: 'openai',
  googleai: 'google-deepmind',
  anthropic: 'anthropic',
  xai: 'xai',
  microsoft: 'microsoft',
  oracle: 'oracle',
  docker: 'docker',
  adobe: 'adobe',
  epicgames: 'epicgames',
  intel: 'intel',
  amd: 'amd',
  nvidia: 'nvidia',
  asus: 'asus',
  hp: 'hp',
  lenovo: 'lenovo'
};

function withRulesSource(provider, owner) {
  const defaultPrefix = `https://raw.githubusercontent.com/${DEFAULT_RULES_OWNER}/Iran-clash-rules/`;
  if (!owner || owner === DEFAULT_RULES_OWNER || !provider.url.startsWith(defaultPrefix)) return provider;
  return {
    ...provider,
    path: provider.path.replace('./ruleset/', `./ruleset/${owner}/`),
    url: `https://raw.githubusercontent.com/${owner}/Iran-clash-rules/` + provider.url.slice(defaultPrefix.length)
  };
}

function toClashIpRule(ip, verdict) {
  const isV6 = ip.includes(':');
  const cidr = ip.includes('/') ? ip : ip + (isV6 ? '/128' : '/32');
  return `${isV6 ? 'IP-CIDR6' : 'IP-CIDR'},${cidr},${verdict},no-resolve`;
}

function buildChainTransportClash(pc) {
  if (pc.network === 'ws') {
    return { 'ws-opts': { path: pc.path || '/', headers: pc.host ? { Host: pc.host } : {} } };
  }
  if (pc.network === 'grpc') {
    return { 'grpc-opts': { 'grpc-service-name': pc.serviceName || '' } };
  }
  return {};
}

function buildChainProxyClash(pc, dialerProxyName, name) {
  const transportOpts = buildChainTransportClash(pc);
  const base = {
    name: name,
    server: pc.address,
    port: pc.port,
    'dialer-proxy': dialerProxyName,
    ...transportOpts
  };
  if (pc.network !== 'tcp') base.network = pc.network;

  if (pc.security === 'tls') {
    base.tls = true;
    base['skip-cert-verify'] = false;
    base['client-fingerprint'] = pc.fp === 'randomized' ? 'random' : (pc.fp || 'chrome');
    if (pc.alpn) base.alpn = pc.alpn;
  } else if (pc.security === 'reality') {
    base.tls = true;
    base['client-fingerprint'] = pc.fp === 'randomized' ? 'random' : (pc.fp || 'chrome');
    base['reality-opts'] = { 'public-key': pc.pbk, 'short-id': pc.sid || '' };
  }

  if (pc.protocol === 'vless') {
    base.type = 'vless';
    base.uuid = pc.uuid;
    if (base.tls) base.servername = pc.sni || pc.address;
    if (pc.flow) base.flow = pc.flow;
    return base;
  }
  if (pc.protocol === 'trojan') {
    base.type = 'trojan';
    base.password = pc.password;
    if (base.tls) base.sni = pc.sni || pc.address;
    return base;
  }
  if (pc.protocol === 'shadowsocks') {
    return { name: name, type: 'ss', server: pc.address, port: pc.port, cipher: pc.method, password: pc.password, 'dialer-proxy': dialerProxyName };
  }
  if (pc.protocol === 'socks') {
    const out = { name: name, type: 'socks5', server: pc.address, port: pc.port, 'dialer-proxy': dialerProxyName };
    if (pc.user) { out.username = pc.user; out.password = pc.pass; }
    if (base.tls) out.tls = true;
    return out;
  }
  if (pc.protocol === 'http') {
    const out = { name: name, type: 'http', server: pc.address, port: pc.port, 'dialer-proxy': dialerProxyName };
    if (pc.user) { out.username = pc.user; out.password = pc.pass; }
    if (base.tls) out.tls = true;
    return out;
  }
}

export function buildClashConfig(token, password, dom, ips, tlsPorts, wsPorts, fp, settings, protocols) {
  const {
    basePath, fragEnable, fakeDnsEnable, ipv6Enable, lanAccess, lanUsername, lanPassword,
    remoteDnsVal, localDnsVal, tcpFastOpen, logLevel, echEnable, routingCountries, blockRules, leastPingInterval, parsedChain, jsonName, customDomainUsed, customDomain,
    sanctionDnsVal, sanctionBypass, customBypassRules, customBlockRules, customSanctionRules, transport, deployTarget
  } = settings;
  const isXhttp = transport === 'xhttp';

  const lanAuth = resolveLanAuth(lanAccess, lanUsername, lanPassword);

  const selectedLogLevel = resolveLogLevel(logLevel);
  const clashLogLevel = selectedLogLevel === 'none' ? 'silent' : selectedLogLevel;

  const selectedCountries = resolveSelectedCountries(routingCountries);
  const selectedBlockRules = resolveSelectedBlockRules(blockRules);
  const blockQuic = !!(blockRules && blockRules.quic);
  const blockProviders = selectedBlockRules.flatMap(c => CLASH_BLOCK_RULES[c] || []).map(p => withRulesSource(p, settings.rulesOwner));
  const intervalSeconds = durationToSeconds(leastPingInterval, 180);

  const selectedSanctionRules = resolveSelectedSanctionRules(sanctionBypass);
  const sanctionProviderNames = selectedSanctionRules.map(c => 'geosite-sanction-' + c);
  const sanctionDnsAddr = (sanctionDnsVal || '178.22.122.100').trim();

  const customBypassDomains = (customBypassRules && customBypassRules.domains) || [];
  const customBypassIps = (customBypassRules && customBypassRules.ips) || [];
  const customBlockDomains = (customBlockRules && customBlockRules.domains) || [];
  const customBlockIps = (customBlockRules && customBlockRules.ips) || [];
  const customSanctionDomains = (customSanctionRules && customSanctionRules.domains) || [];

  const useVless = isXhttp || !protocols || protocols.vless !== false;
  const useTrojan = !isXhttp && !!(protocols && protocols.trojan);

  const proxies = [];
  const proxyTags = [];
  const chainProxyTags = [];
  const addrLabels = buildAddressLabels(ips);
  const nodeName = (protocol, isTls, port, ipIdx, customHost) => resolveNodeName({ protocol, transport, tls: isTls, port, ech: echEnable, deployTarget, customHost, addrLabel: addrLabels[ipIdx], fp });

  ips.forEach((ip, ipIdx) => {

    [...tlsPorts.map(p => ({ port: p, isTls: true })), ...wsPorts.map(p => ({ port: p, isTls: false }))].forEach(({ port, isTls }) => {
      const baseProxy = {
        server: ip,
        port: parseInt(port),
        'packet-encoding': '',
        udp: false,
        'ip-version': ipv6Enable ? 'ipv4-prefer' : 'ipv4',
        tfo: tcpFastOpen,
        ...(isXhttp
          ? { network: 'xhttp', 'xhttp-opts': { path: basePath, host: dom, mode: 'stream-one' } }
          : { network: 'ws', 'ws-opts': { path: basePath, 'max-early-data': 2560, 'early-data-header-name': 'Sec-WebSocket-Protocol', headers: { Host: dom } } })
      };
      if (isTls) {
        baseProxy.tls = true;
        baseProxy['client-fingerprint'] = fp === 'randomized' ? 'random' : fp;
        baseProxy['skip-cert-verify'] = false;
        baseProxy.alpn = [isXhttp ? 'h2' : 'http/1.1'];
      }

      if (useVless) {
        const tag = nodeName('VLESS', isTls, port, ipIdx, isXhttp);
        const proxy = { name: tag, type: 'vless', uuid: token, ...baseProxy };
        if (isTls) {
          proxy.servername = randomizeCase(dom);
          if (echEnable) proxy['ech-opts'] = { enable: true, 'query-server-name': dom };
        }
        proxies.push(proxy);
        proxyTags.push(tag);
        if (parsedChain) {
          const chainTag = 'chain-' + tag;
          proxies.push(buildChainProxyClash(parsedChain, tag, chainTag));
          chainProxyTags.push(chainTag);
        }
      }
      if (useTrojan) {
        const tag = nodeName('TROJAN', isTls, port, ipIdx, isXhttp);
        const proxy = { name: tag, type: 'trojan', password: password, ...baseProxy };
        if (isTls) {
          proxy.sni = randomizeCase(dom);
          if (echEnable) proxy['ech-opts'] = { enable: true, 'query-server-name': dom };
        }
        proxies.push(proxy);
        proxyTags.push(tag);
        if (parsedChain) {
          const chainTag = 'chain-' + tag;
          proxies.push(buildChainProxyClash(parsedChain, tag, chainTag));
          chainProxyTags.push(chainTag);
        }
      }
    });
  });

  const domainMarkApplies = !!(customDomainUsed && customDomain);
  if (domainMarkApplies) {
    ips.forEach((ip, ipIdx) => {
      tlsPorts.forEach(port => {
        const baseProxy = {
          server: ip,
          port: parseInt(port),
          'packet-encoding': '',
          udp: false,
          'ip-version': ipv6Enable ? 'ipv4-prefer' : 'ipv4',
          tfo: tcpFastOpen,
          ...(isXhttp
            ? { network: 'xhttp', 'xhttp-opts': { path: basePath, host: customDomain, mode: 'stream-one' } }
            : { network: 'ws', 'ws-opts': { path: basePath, 'max-early-data': 2560, 'early-data-header-name': 'Sec-WebSocket-Protocol', headers: { Host: customDomain } } }),
          tls: true,
          'client-fingerprint': fp === 'randomized' ? 'random' : fp,
          'skip-cert-verify': false,
          alpn: [isXhttp ? 'h2' : 'http/1.1']
        };

        if (useVless) {
          const tag = nodeName('VLESS', true, port, ipIdx, true);
          const proxy = { name: tag, type: 'vless', uuid: token, ...baseProxy };
          proxy.servername = randomizeCase(customDomain);
          if (echEnable) proxy['ech-opts'] = { enable: true, 'query-server-name': customDomain };
          proxies.push(proxy);
          proxyTags.push(tag);
          if (parsedChain) {
            const chainTag = 'chain-' + tag;
            proxies.push(buildChainProxyClash(parsedChain, tag, chainTag));
            chainProxyTags.push(chainTag);
          }
        }
        if (useTrojan) {
          const tag = nodeName('TROJAN', true, port, ipIdx, true);
          const proxy = { name: tag, type: 'trojan', password: password, ...baseProxy };
          proxy.sni = randomizeCase(customDomain);
          if (echEnable) proxy['ech-opts'] = { enable: true, 'query-server-name': customDomain };
          proxies.push(proxy);
          proxyTags.push(tag);
          if (parsedChain) {
            const chainTag = 'chain-' + tag;
            proxies.push(buildChainProxyClash(parsedChain, tag, chainTag));
            chainProxyTags.push(chainTag);
          }
        }
      });
    });
  }

  const urltestTag = resolveTcbLabel(jsonName, echEnable, fragEnable, domainMarkApplies, transport, deployTarget) + (parsedChain ? ' ⛓️' : '');
  const selectorTag = parsedChain ? 'Best Ping 🚀 ⛓️' : 'Best Ping 🚀';
  const activeProxyTags = parsedChain ? chainProxyTags : proxyTags;
  const selectorTags = [urltestTag, ...activeProxyTags];

  const configObj = {
    'mixed-port': 7890,
    ipv6: true,
    'allow-lan': lanAccess,
    ...(lanAuth ? { authentication: [lanAuth.username + ':' + lanAuth.password] } : {}),
    'unified-delay': false,
    'log-level': clashLogLevel,
    mode: 'rule',
    'disable-keep-alive': false,
    'keep-alive-idle': 10,
    'keep-alive-interval': 15,
    'tcp-concurrent': true,
    'geo-auto-update': true,
    'geo-update-interval': 168,
    'external-controller': '127.0.0.1:9090',
    'external-controller-cors': { 'allow-origins': ['*'], 'allow-private-network': true },
    'external-ui': 'ui',
    profile: { 'store-selected': true, 'store-fake-ip': true },
    tun: {
      enable: true,
      stack: 'mixed',
      'auto-route': true,
      'strict-route': true,
      'auto-detect-interface': true,
      'dns-hijack': ['any:53', 'tcp://any:53'],
      mtu: 9000
    },
    sniffer: {
      enable: true,
      'force-dns-mapping': true,
      'parse-pure-ip': true,
      'override-destination': true,
      sniff: {
        HTTP: { ports: wsPorts.map(Number) },
        TLS: { ports: tlsPorts.map(Number) }
      }
    },
    dns: {
      enable: true,
      'respect-rules': true,
      'use-system-hosts': false,
      listen: `${lanAccess ? '0.0.0.0' : '127.0.0.1'}:1053`,
      ipv6: ipv6Enable,
      nameserver: [`${remoteDnsVal}#${selectorTag}`],
      'proxy-server-nameserver': [`${localDnsVal}#DIRECT`],
      'direct-nameserver': [`${localDnsVal}#DIRECT`],
      'direct-nameserver-follow-policy': true,
      'nameserver-policy': Object.fromEntries([
        ...selectedCountries.map(c => ['rule-set:geosite-' + c, `${localDnsVal}#DIRECT`]),
        ...blockProviders.filter(p => p.behavior === 'domain').map(p => ['rule-set:' + p.name, 'rcode://refused']),
        ...sanctionProviderNames.map(name => ['rule-set:' + name, `${sanctionDnsAddr}#DIRECT`]),
        ...customSanctionDomains.map(d => ['+.' + d, `${sanctionDnsAddr}#DIRECT`])
      ]),
      'enhanced-mode': fakeDnsEnable ? 'fake-ip' : 'redir-host',
      ...(fakeDnsEnable ? {
        'fake-ip-range': '198.18.0.1/16',
        'fake-ip-filter-mode': 'blacklist',
        'fake-ip-filter': ['+.lan', '+.local']
      } : {})
    },
    proxies: proxies,
    'proxy-groups': [
      { name: selectorTag, type: 'select', proxies: selectorTags },
      { name: urltestTag, type: 'url-test', proxies: activeProxyTags, url: 'https://www.gstatic.com/generate_204', interval: intervalSeconds, tolerance: 50 }
    ],
    'rule-providers': Object.fromEntries([
      ...selectedCountries.flatMap(c => {
        const source = CLASH_COUNTRY_RULES[c];
        const rules = {
          geosite: withRulesSource(source.geosite, settings.rulesOwner),
          geoip: withRulesSource(source.geoip, settings.rulesOwner)
        };
        return [
          ['geosite-' + c, {
            type: 'http',
            format: rules.geosite.format,
            behavior: rules.geosite.behavior,
            path: rules.geosite.path,
            interval: 86400,
            url: rules.geosite.url
          }],
          ['geoip-' + c, {
            type: 'http',
            format: rules.geoip.format,
            behavior: rules.geoip.behavior,
            path: rules.geoip.path,
            interval: 86400,
            url: rules.geoip.url
          }]
        ];
      }),
      ...blockProviders.map(p => [p.name, {
        type: 'http',
        format: 'text',
        behavior: p.behavior,
        path: p.path,
        interval: 86400,
        url: p.url
      }]),
      ...selectedSanctionRules.map(c => ['geosite-sanction-' + c, {
        type: 'http',
        format: 'yaml',
        behavior: 'domain',
        path: './ruleset/geosite-sanction-' + c + '.yaml',
        interval: 86400,
        url: 'https://raw.githubusercontent.com/MetaCubeX/meta-rules-dat/meta/geo/geosite/' + CLASH_SANCTION_NAMES[c] + '.yaml'
      }])
    ]),
    rules: [
      'GEOIP,lan,DIRECT,no-resolve',
      ...(blockQuic ? ['NETWORK,udp,REJECT'] : []),
      ...blockProviders.map(p => `RULE-SET,${p.name},REJECT`),
      ...customBlockDomains.map(d => `DOMAIN-SUFFIX,${d},REJECT`),
      ...customBlockIps.map(ip => toClashIpRule(ip, 'REJECT')),
      ...selectedCountries.flatMap(c => [`RULE-SET,geosite-${c},DIRECT`, `RULE-SET,geoip-${c},DIRECT`]),
      ...sanctionProviderNames.map(name => `RULE-SET,${name},DIRECT`),
      ...customSanctionDomains.map(d => `DOMAIN-SUFFIX,${d},DIRECT`),
      ...customBypassDomains.map(d => `DOMAIN-SUFFIX,${d},DIRECT`),
      ...customBypassIps.map(ip => toClashIpRule(ip, 'DIRECT')),
      'MATCH,' + selectorTag
    ],
    ntp: { enable: true, server: 'time.cloudflare.com', port: 123, interval: 30 }
  };

  return JSON.stringify(configObj, null, 2);
}