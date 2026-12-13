import { BlockList, isIP } from 'node:net'

const blockedIpv4Subnets: Array<[string, number]> = [
  ['0.0.0.0', 8], // "this" network and unspecified
  ['10.0.0.0', 8], // private
  ['100.64.0.0', 10], // carrier-grade NAT
  ['127.0.0.0', 8], // loopback
  ['169.254.0.0', 16], // link-local
  ['172.16.0.0', 12], // private
  ['192.0.0.0', 24], // IETF protocol assignments
  ['192.0.2.0', 24], // documentation
  ['192.88.99.0', 24], // 6to4 relay anycast
  ['192.168.0.0', 16], // private
  ['198.18.0.0', 15], // benchmarking
  ['198.51.100.0', 24], // documentation
  ['203.0.113.0', 24], // documentation
  ['224.0.0.0', 4], // multicast
  ['240.0.0.0', 4], // reserved and broadcast
]

const blockedIpv6Subnets: Array<[string, number]> = [
  ['::', 128], // unspecified
  ['::1', 128], // loopback
  ['64:ff9b::', 96], // NAT64
  ['64:ff9b:1::', 48], // local-use NAT64
  ['100::', 64], // discard
  ['2001:db8::', 32], // documentation
  ['fc00::', 7], // unique local
  ['fe80::', 10], // link-local
  ['fec0::', 10], // deprecated site-local
  ['ff00::', 8], // multicast
]

const blockList = new BlockList()
// Node also matches IPv4 input against IPv4-mapped IPv6 rules, so mapped
// addresses are checked separately and only for IPv6 input.
const ipv4MappedList = new BlockList()
ipv4MappedList.addSubnet('::ffff:0:0', 96, 'ipv6')
for (const [network, prefix] of blockedIpv4Subnets) {
  blockList.addSubnet(network, prefix, 'ipv4')
}
for (const [network, prefix] of blockedIpv6Subnets) {
  blockList.addSubnet(network, prefix, 'ipv6')
}

/** Returns whether an address must not be contacted by the import fetcher. */
export function isBlockedAddress(address: string): boolean {
  const version = isIP(address)
  if (version === 4) return blockList.check(address, 'ipv4')
  if (version === 6)
    return (
      ipv4MappedList.check(address, 'ipv6') || blockList.check(address, 'ipv6')
    )
  return true
}
