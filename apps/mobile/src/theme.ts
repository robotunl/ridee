export const colors = {
  background: "#080E1A",
  surface: "#0F1828",
  surfaceRaised: "#152238",
  surfaceAlt: "#1B2A44",
  border: "#22314A",
  borderStrong: "#2E4263",
  text: "#F4F7FB",
  textMuted: "#95A4BC",
  textFaint: "#63728A",
  primary: "#2DD4BF",
  primaryStrong: "#14B8A6",
  primarySoft: "rgba(45, 212, 191, 0.14)",
  onPrimary: "#04211D",
  accent: "#FB923C",
  accentSoft: "rgba(251, 146, 60, 0.16)",
  danger: "#F87171",
  dangerSoft: "rgba(248, 113, 113, 0.15)",
  success: "#4ADE80",
  warning: "#FBBF24",
  info: "#60A5FA",
  white: "#FFFFFF",
  black: "#000000",
} as const;

export const spacing = {
  xxs: 4,
  xs: 6,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  xxxl: 40,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 18,
  xl: 26,
  full: 999,
} as const;

export const gradients = {
  hero: ["#0F766E", "#0B1728"] as const,
  accent: ["#9A3D0A", "#1E1410"] as const,
} as const;

export const type = {
  display: 40,
  title: 28,
  heading: 22,
  subheading: 18,
  body: 15,
  small: 13,
  tiny: 11,
} as const;
