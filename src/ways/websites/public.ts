/**
 * Tells what is out on the internet from this computer and the network it is in, which no website may reach through
 * glopper.
 */
import { BlockList, isIPv4 } from 'node:net';
import { networkInterfaces } from 'node:os';

/** Those that aren't out there, from the registry of IANA: private ones, those for a purpose of their own and examples. */
const RESERVED = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
] as const;
/** Of the longer ones only those from `2000::` on are out there. Some of them aren't either, or lead on to a short one. */
const RESERVED_LONG = [
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['3fff::', 20],
] as const;

const outside = new BlockList();
outside.addSubnet('2000::', 3, 'ipv6');
const reserved = new BlockList();
for (const [net, size] of RESERVED) reserved.addSubnet(net, size, 'ipv4');
for (const [net, size] of RESERVED_LONG) reserved.addSubnet(net, size, 'ipv6');

/** The networks this computer is in right now. Its own address can be a public one too. */
function around(): BlockList {
  const all = new BlockList();
  for (const { address, cidr } of Object.values(networkInterfaces()).flatMap((one) => one ?? [])) {
    const size = Number(cidr?.split('/')[1] ?? 128);
    const [own = ''] = address.split('%');
    all.addSubnet(own, isIPv4(own) ? Math.min(size, 32) : size, isIPv4(own) ? 'ipv4' : 'ipv6');
  }
  return all;
}

/** `near` are the networks around this computer. */
export function isPublic(address: string, near = around()): boolean {
  const kind = isIPv4(address) ? 'ipv4' : 'ipv6';
  if (kind === 'ipv6' && !outside.check(address, kind)) return false;
  return !reserved.check(address, kind) && !near.check(address, kind);
}
