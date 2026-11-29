import type { TagCategory } from "../types/qbank";

/**
 * Official USMLE Q-Bank Default Taxonomy (39 canonical tags: 13 Subjects + 26 Systems).
 */
export const OFFICIAL_USMLE_SUBJECTS: readonly string[] = [
  "Anatomy",
  "Behavioral science",
  "Biochemistry",
  "Biostatistics",
  "Embryology",
  "Genetics",
  "Histology",
  "Immunology",
  "Microbiology",
  "Pathology",
  "Pathophysiology",
  "Pharmacology",
  "Physiology",
] as const;

export const OFFICIAL_USMLE_SYSTEMS: readonly string[] = [
  // General Principles & Foundational Systems
  "Biochemistry (General Principles)",
  "Genetics (General Principles)",
  "Microbiology (General Principles)",
  "Pathology (General Principles)",
  "Pharmacology (General Principles)",
  "Biostatistics & Epidemiology",
  "Poisoning & Environmental Exposure",
  "Psychiatric/Behavioral & Substance Use Disorder",
  "Social Sciences (Ethics/Legal/Professional)",
  "Miscellaneous (Multisystem)",
  // Organ Systems
  "Allergy & Immunology",
  "Cardiovascular System",
  "Dermatology",
  "Ear, Nose & Throat (ENT)",
  "Endocrine, Diabetes & Metabolism",
  "Female Reproductive System & Breast",
  "Gastrointestinal & Nutrition",
  "Hematology & Oncology",
  "Infectious Diseases",
  "Male Reproductive System",
  "Nervous System",
  "Ophthalmology",
  "Pregnancy, Childbirth & Puerperium",
  "Pulmonary & Critical Care",
  "Renal, Urinary Systems & Electrolytes",
  "Rheumatology/Orthopedics & Sports",
] as const;

export const OFFICIAL_USMLE_TAGS: ReadonlyArray<{
  name: string;
  category: TagCategory;
}> = [
  ...OFFICIAL_USMLE_SUBJECTS.map((name) => ({
    name,
    category: "discipline" as TagCategory,
  })),
  ...OFFICIAL_USMLE_SYSTEMS.map((name) => ({
    name,
    category: "system" as TagCategory,
  })),
];

/**
 * Non-destructive mapping from legacy 12-tag starter defaults to the canonical 39-tag taxonomy.
 */
export const LEGACY_TAG_REMAP: Record<string, { name: string; category: TagCategory }> = {
  Cardiovascular: { name: "Cardiovascular System", category: "system" },
  Cardiology: { name: "Cardiovascular System", category: "system" },
  "Renal & Electrolytes": {
    name: "Renal, Urinary Systems & Electrolytes",
    category: "system",
  },
  Renal: { name: "Renal, Urinary Systems & Electrolytes", category: "system" },
  Endocrine: { name: "Endocrine, Diabetes & Metabolism", category: "system" },
  Pulmonary: { name: "Pulmonary & Critical Care", category: "system" },
  Neurology: { name: "Nervous System", category: "system" },
  "Infectious Disease": { name: "Infectious Diseases", category: "system" },
  Gastrointestinal: { name: "Gastrointestinal & Nutrition", category: "system" },
  Reproductive: {
    name: "Female Reproductive System & Breast",
    category: "system",
  },
  Musculoskeletal: {
    name: "Rheumatology/Orthopedics & Sports",
    category: "system",
  },
  Psychiatry: {
    name: "Psychiatric/Behavioral & Substance Use Disorder",
    category: "system",
  },
};

export const OFFICIAL_TAGS_PROMPT_LIST = OFFICIAL_USMLE_TAGS.map((t) => t.name).join(
  ", "
);
