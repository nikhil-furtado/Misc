import type { PaletteSeed } from "../src/index";

/** The 12 fixed seeds whose solved role sets are kept in fixtures/solver-golden.json. */
export const GOLDEN_SEEDS: readonly PaletteSeed[] = [
  { brand: "#E8441A" },
  { brand: "#F2A007" },
  { brand: "#777777" },
  { brand: "#1B2A55" },
  { brand: "#FFFF00" },
  { brand: "#FAFAFA" },
  { brand: "#050505" },
  { brand: "#00A86B" },
  { brand: "#2F6FDE", mode: "dark" },
  { brand: "#D62728", secondary: "#1F77B4" },
  { brand: "#1B2A9E", paper: "#888888", mode: "light" },
  { brand: "#E8441A", paper: "#101214" },
];
