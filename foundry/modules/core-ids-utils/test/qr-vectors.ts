// Reference QR symbols, module for module: one row per hex string (last nibble zero-padded). The first two and last
// two were produced by an independent reference encoder and read back by a camera-grade decoder; the middle four
// by the pinned reference encoder with the same text, version, level and forced mask. Data for the tests only.
import type { QrEcc, QrMode } from "../src/qr";

export interface QrVector {
  text: string;
  version: number;
  ecc: QrEcc;
  mask: number;
  mode: QrMode;
  rows: string[];
}

export const QR_VECTORS: QrVector[] = [
  { text: "HELLO WORLD", version: 1, ecc: "M", mask: 2, mode: "alphanumeric", rows: [
    "fe4bf8", "827a08", "bacae8", "bab2e8", "badae8", "82ea08", "feabf8", "009800", "be2be0", "bd8cf8", "273148",
    "308100", "77b020", "00be58", "fe6ae8", "82ff30", "baa870", "baa960", "ba94c0", "820028", "feb480",
  ] },
  { text: "01234567", version: 1, ecc: "H", mask: 0, mode: "numeric", rows: [
    "fe93f8", "826208", "ba42e8", "ba9ae8", "ba12e8", "825208", "feabf8", "002800", "2ef448", "943510", "1f9b70",
    "81c390", "760108", "00de10", "fe2e88", "82f258", "ba96e8", "ba3570", "bac328", "8215c0", "fe3128",
  ] },
  { text: "TKT-0421", version: 1, ecc: "Q", mask: 5, mode: "alphanumeric", rows: [
    "feebf8", "828208", "ba12e8", "ba2ae8", "ba3ae8", "823a08", "feabf8", "001000", "439c18", "857298", "62a498",
    "80b888", "ebaa78", "00ee70", "fe9b30", "821ca8", "ba09b0", "ba6920", "ba4238", "8280a8", "fe3520",
  ] },
  { text: "https://sample.example/kiosk/ksk_0001.3f9a1c0b7e2d4a6f8b1c3d5e", version: 5, ecc: "M", mask: 3, mode: "byte", rows: [
    "fe978023f8", "82a5c00a08", "ba3b11fae8", "babfebf2e8", "ba1fb89ae8", "820dfa8a08", "feaaaaabf8",
    "00a8121800", "b75023ba58", "a1a72ac950", "e380dfac80", "a432884e60", "3f117af7f8", "10cfe6b7c8",
    "065e1ce0a0", "99d7111f90", "f25d526d70", "e1c832ff38", "877c299278", "f84bca9190", "db17552dc8",
    "ddb25d8840", "63ea218100", "15f940e2f0", "3a458466a8", "790c477fd8", "7b5c06efd0", "a0331eb600",
    "3336155fa8", "00e70fe8b8", "fe83aaaaa8", "82c77d9880", "ba2c894fc0", "bae1c01690", "baf92622d0",
    "822311d5a0", "feaee3f0b8",
  ] },
  { text: "https://sample.example/g/east-wing-station", version: 3, ecc: "M", mask: 6, mode: "byte", rows: [
    "fea42bf8", "8294d208", "ba949ae8", "ba2c4ae8", "ba92f2e8", "82300208", "feaaabf8", "006c9000", "9fcae4b8",
    "b1a1f1b0", "be918ba0", "d5f943c8", "76499208", "753ba3f8", "afb59ba8", "20e10728", "6b3c1d40", "cc9578b0",
    "dab970c8", "ed641ae0", "c2a2dff0", "00e708c0", "fe95bac0", "82a95880", "baf71fd0", "baf39c08", "ba031db8",
    "82383768", "fec039c0",
  ] },
  { text: "नमस्ते Sample", version: 2, ecc: "L", mask: 7, mode: "byte", rows: [
    "fe4abf8", "829e208", "bafa2e8", "ba712e8", "ba872e8", "82d6208", "feaabf8", "00c9800", "d322bb0", "b936ef8",
    "e6e3380", "fc85920", "970c918", "1db8ef8", "b209a30", "7c0f870", "d358fa8", "00c3888", "fec1ab0", "827b8c0",
    "ba1ff90", "baaf7a0", "ba0e328", "82cffa0", "fe9d698",
  ] },
  { text: "The quick brown fox jumps over the lazy dog while the gym opens at six in the morning, every day but Sunday. ", version: 9, ecc: "Q", mask: 1, mode: "byte", rows: [
    "fe402e493ba3f8", "820b95e1b23208", "ba0e79364452e8", "ba975f35556ae8", "ba5128fee3a2e8", "8280928c3a6208",
    "feaaaaaaaaabf8", "00905a8e8a8800", "620cb7fafaa340", "09a289341dd068", "97ec36f5ed8ce8", "785a6843fc40c0",
    "5e532c92cc2ac8", "edb27f28fc8108", "7acc881c644b68", "64683e3898a4c0", "a64feeaacaa3d8", "345077b84c5010",
    "f6aef43b5884c8", "e98a8d4ed1e3d0", "9e408515daf6c0", "716abf3ed10000", "062caa7fdac5c0", "84cea1448ad0c8",
    "1fc6a4fef8bf80", "28fdb68bc85888", "6ab236ae85caa8", "68b0248819e880", "7fc633f868cfb8", "21f2af90c9f058",
    "17487ace5cfae8", "d12e4dbf3cdb58", "9712a399efba40", "69aaac13454148", "423cde79dd4a58", "9d7d2bcc8fdbd8",
    "b63703b0eabf58", "6c69da70414928", "ba99256adc4be8", "a034f1aceebed0", "debb7a9bccd9d0", "14854b5b7943d8",
    "de098784e51328", "60a1173e8d1b80", "139b2bfcabffd8", "00ec618d054888", "fe167daab9dab8", "8221248ceaa8c8",
    "ba053bfc8aff80", "ba2631fdc081e8", "bad91a269c46c8", "82800c23c68d40", "fe2ca1f4a4e2c8",
  ] },
  { text: "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx", version: 11, ecc: "M", mask: 4, mode: "byte", rows: [
    "febc2ba1ca7cdbf8", "823b8d5260d65a08", "ba6a1518ea7cbae8", "bae1cc43a0d66ae8", "bab5319f8e7cb2e8",
    "82aa84c8c6d62208", "feaaaaaaaaaaabf8", "00f28d98ca7cb000", "8b9722af9f29ffc8", "ad24b0884a7cb7b0",
    "2bccfa251f29fae0", "6dfb04884a7cb7b0", "2f9722a51f29fae0", "f524b0884a7cb7b0", "ab4abc251f29fae0",
    "bcf90288527cb7b0", "6ed340a51729fae0", "3442b288427cb7b0", "aaeefc650f29fae0", "bc9924a84a7cb7b8",
    "6eff66051f29faf8", "3430626a4a7cb7b0", "aa905bb91f29fae0", "b0b6e0840e7cb7b0", "7edbfeaf3d29fae0",
    "344edb18e87cb7b0", "9a91cba47929fae0", "f42e70894a7cb7b0", "3fcbe72f9f29ffe0", "48cedb88ca7cb8b0",
    "3a90cb3a9f29eae0", "c8a7f188ca7cb8b0", "ffcbe73f9f29efe0", "81cedb9dca7ca2b0", "d276ef3f9f29e060",
    "75c5959d427ca2b0", "7fcd873f8f29e060", "4d28fb9d5a7ca2a0", "db34cf1f9729e068", "7581d3dd4a7ca2b0",
    "7e7f3fff9f29e068", "4c10fcbd4a7ca2b0", "dbb3523f9f29e060", "74e6eb1d687ca2b0", "4e70653fdb29e060",
    "6c1813850e7ca2b0", "8bbbcb33bd29e060", "94e7639f4a7ca2b0", "0669fd2d9f29e060", "8c090b9b4a7ca2b0",
    "3fbacb3e1f29e060", "e8f67b9dca7ca2b0", "f3e9fd3f9f29efe0", "00890b98ca7ca8b0", "feba8f2a9f29fae0",
    "82525d88d27cb8b0", "ba8bbb2f9729ffe0", "ba492b87427cb828", "ba78cf738f29ed70", "82105ba7ca7cb830",
    "feb864929f29ed78",
  ] },
];

/** A symbol as one hex string per row, the vectors' own notation. */
export function hexRows(modules: readonly (readonly boolean[])[]): string[] {
  return modules.map((row) => {
    const bits = row.map((m) => (m ? "1" : "0")).join("");
    const padded = bits.padEnd(Math.ceil(bits.length / 4) * 4, "0");
    let hex = "";
    for (let i = 0; i < padded.length; i += 4) hex += Number.parseInt(padded.slice(i, i + 4), 2).toString(16);
    return hex;
  });
}
