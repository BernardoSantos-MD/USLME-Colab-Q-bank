export interface LabCategory {
  category: string;
  items: { name: string; reference: string }[];
}

export const USMLE_LAB_VALUES: LabCategory[] = [
  {
    category: "Serum / Electrolytes & Renal",
    items: [
      { name: "Sodium (Na+)", reference: "136–146 mEq/L" },
      { name: "Potassium (K+)", reference: "3.5–5.0 mEq/L" },
      { name: "Chloride (Cl-)", reference: "95–105 mEq/L" },
      { name: "Bicarbonate (HCO3-)", reference: "22–28 mEq/L" },
      { name: "BUN (Urea nitrogen)", reference: "7–18 mg/dL" },
      { name: "Creatinine", reference: "0.6–1.2 mg/dL" },
      { name: "Calcium (Ca2+)", reference: "8.4–10.2 mg/dL" },
      { name: "Magnesium (Mg2+)", reference: "1.5–2.0 mEq/L" },
      { name: "Phosphorus", reference: "3.0–4.5 mg/dL" },
      { name: "Glucose (fasting)", reference: "70–100 mg/dL" },
      { name: "Osmolality (serum)", reference: "275–295 mOsmol/kg H2O" },
    ],
  },
  {
    category: "Arterial Blood Gas (ABG, room air)",
    items: [
      { name: "pH", reference: "7.35–7.45" },
      { name: "Pco2", reference: "33–45 mm Hg" },
      { name: "Po2", reference: "75–105 mm Hg" },
      { name: "O2 Saturation", reference: "95%–100%" },
    ],
  },
  {
    category: "Hepatic & Pancreatic",
    items: [
      { name: "AST (SGOT)", reference: "12–38 U/L" },
      { name: "ALT (SGPT)", reference: "10–40 U/L" },
      { name: "Alkaline phosphatase", reference: "25–100 U/L" },
      { name: "Total Bilirubin / Direct", reference: "0.1–1.0 / 0.0–0.3 mg/dL" },
      { name: "Albumin", reference: "3.5–5.5 g/dL" },
      { name: "Amylase / Lipase", reference: "25–125 U/L / 13–60 U/L" },
    ],
  },
  {
    category: "Hematology & Coagulation",
    items: [
      { name: "Hemoglobin (M / F)", reference: "13.5–17.5 / 12.0–16.0 g/dL" },
      { name: "Hematocrit (M / F)", reference: "41%–53% / 36%–46%" },
      { name: "MCV", reference: "80–100 fL" },
      { name: "Leukocyte count (WBC)", reference: "4,500–11,000 /mm3" },
      { name: "Platelet count", reference: "150,000–400,000 /mm3" },
      { name: "Reticulocyte count", reference: "0.5%–1.5%" },
      { name: "PT / INR", reference: "11–15 sec / 0.8–1.2" },
      { name: "PTT (activated)", reference: "25–40 sec" },
    ],
  },
  {
    category: "Endocrine & Lipids",
    items: [
      { name: "TSH", reference: "0.5–5.0 µU/mL" },
      { name: "HbA1c", reference: "< 5.7% (normal); ≥ 6.5% (DM)" },
      { name: "Total Cholesterol", reference: "< 200 mg/dL" },
      { name: "LDL / HDL", reference: "< 100 / > 40 mg/dL" },
      { name: "Triglycerides", reference: "< 150 mg/dL" },
    ],
  },
];
