/**
 * Blood marker catalogue: canonical ids, display names, display groups, the
 * unit we store, fallback reference ranges, and the names Indian labs print
 * (Thyrocare, Healthians, Redcliffe, Orange Health, SRL, Dr Lal…).
 *
 * The `/health-add` skill maps each line of a lab report to an id here. A
 * report's own reference range always wins over `ref` below; `ref` only fills
 * in when the report doesn't print one.
 */

export type MarkerGroup =
  | "Heart"
  | "Metabolism"
  | "Liver"
  | "Kidneys"
  | "Blood"
  | "Iron"
  | "Thyroid"
  | "Vitamins"
  | "Inflammation"
  | "Hormones";

export const MARKER_GROUPS: MarkerGroup[] = [
  "Heart",
  "Metabolism",
  "Liver",
  "Kidneys",
  "Blood",
  "Iron",
  "Thyroid",
  "Vitamins",
  "Inflammation",
  "Hormones",
];

export interface MarkerDef {
  id: string;
  name: string;
  group: MarkerGroup;
  unit: string;
  ref?: { low?: number; high?: number };
  aliases?: string[];
  /** Plain-language meaning, shown in the (i) tooltip on /health. */
  about: string;
}

export const MARKERS: MarkerDef[] = [
  // Heart (lipids)
  { id: "total_cholesterol", name: "Total cholesterol", group: "Heart", unit: "mg/dL", ref: { high: 200 }, aliases: ["cholesterol total", "serum cholesterol"], about: "All cholesterol carried in the blood, the 'good' HDL and the 'bad' LDL together. Useful as a rough overview; LDL and non-HDL say more about heart risk." },
  { id: "ldl", name: "LDL cholesterol", group: "Heart", unit: "mg/dL", ref: { high: 100 }, aliases: ["ldl cholesterol direct", "ldl-c", "low density lipoprotein"], about: "'Bad' cholesterol. LDL particles carry cholesterol into artery walls, where it can build up as plaque. Lower is better for long-term heart health." },
  { id: "hdl", name: "HDL cholesterol", group: "Heart", unit: "mg/dL", ref: { low: 40 }, aliases: ["hdl cholesterol direct", "hdl-c", "high density lipoprotein"], about: "'Good' cholesterol. HDL carries excess cholesterol away from the arteries back to the liver. Higher is generally better; exercise raises it." },
  { id: "triglycerides", name: "Triglycerides", group: "Heart", unit: "mg/dL", ref: { high: 150 }, aliases: ["tg", "serum triglycerides"], about: "Fat in the blood from food, especially sugar, refined carbs and alcohol. High levels add to heart risk. Rises after a meal, so non-fasting samples read higher." },
  { id: "vldl", name: "VLDL cholesterol", group: "Heart", unit: "mg/dL", ref: { high: 30 }, about: "Very-low-density lipoprotein: particles that carry triglycerides from the liver. Usually calculated as triglycerides \u00f7 5, so it tracks triglycerides." },
  { id: "non_hdl", name: "Non-HDL cholesterol", group: "Heart", unit: "mg/dL", ref: { high: 130 }, about: "Total cholesterol minus HDL: all the cholesterol in particles that can clog arteries. Often a better heart-risk measure than LDL alone." },
  { id: "apob", name: "Apolipoprotein B", group: "Heart", unit: "mg/dL", ref: { high: 90 }, aliases: ["apo b", "apo-b"], about: "Apolipoprotein B counts the number of artery-clogging particles directly. Many cardiologists consider it the best single lipid marker of heart risk." },
  { id: "lpa", name: "Lipoprotein(a)", group: "Heart", unit: "mg/dL", ref: { high: 30 }, aliases: ["lp(a)", "lp a"], about: "Lipoprotein(a), an inherited type of LDL particle. Levels are mostly set by genes; high levels raise heart risk regardless of other numbers." },

  // Metabolism
  { id: "glucose_fasting", name: "Fasting glucose", group: "Metabolism", unit: "mg/dL", ref: { low: 70, high: 100 }, aliases: ["fasting blood sugar", "fbs", "glucose fasting", "blood sugar fasting"], about: "Blood sugar after at least 8 hours without food. Shows how well the body controls sugar at rest; 100\u2013125 suggests prediabetes." },
  { id: "hba1c", name: "HbA1c", group: "Metabolism", unit: "%", ref: { high: 5.7 }, aliases: ["glycosylated hemoglobin", "glycated haemoglobin", "glycosylated hb", "hba1c"], about: "Share of red blood cells with sugar stuck to them. Reflects average blood sugar over the past 2\u20133 months. Under 5.7% is normal, 5.7\u20136.4% prediabetes." },
  { id: "glucose_random", name: "Glucose (random)", group: "Metabolism", unit: "mg/dL", ref: { low: 70, high: 140 }, aliases: ["random blood sugar", "rbs", "glucose random"], about: "Blood sugar at whatever time the sample was taken, regardless of meals. Only very high values (over 200) are a concern on their own." },
  { id: "avg_glucose", name: "Average blood glucose", group: "Metabolism", unit: "mg/dL", ref: { high: 117 }, aliases: ["abg", "estimated average glucose", "eag"], about: "Average blood sugar over the past 2\u20133 months, calculated from HbA1c." },
  { id: "insulin_fasting", name: "Fasting insulin", group: "Metabolism", unit: "µIU/mL", ref: { low: 2.6, high: 24.9 }, aliases: ["insulin fasting", "serum insulin"], about: "Insulin after an overnight fast. High fasting insulin with normal sugar can be an early sign of insulin resistance." },
  { id: "uric_acid", name: "Uric acid", group: "Metabolism", unit: "mg/dL", ref: { low: 3.5, high: 7.2 }, aliases: ["serum uric acid"], about: "Waste product from breaking down purines (in meat, seafood, beer). High levels can cause gout and kidney stones." },

  // Liver
  { id: "alt", name: "ALT (SGPT)", group: "Liver", unit: "U/L", ref: { high: 41 }, aliases: ["sgpt", "alanine aminotransferase", "alanine transaminase"], about: "Liver enzyme that leaks into the blood when liver cells are damaged. The most liver-specific enzyme; raised by fatty liver, alcohol, some medicines, and briefly by very hard exercise." },
  { id: "ast", name: "AST (SGOT)", group: "Liver", unit: "U/L", ref: { high: 40 }, aliases: ["sgot", "aspartate aminotransferase", "aspartate transaminase"], about: "Enzyme found in the liver and muscles. Rises with liver damage, but also for a day or two after heavy training." },
  { id: "alp", name: "Alkaline phosphatase", group: "Liver", unit: "U/L", ref: { low: 40, high: 129 }, aliases: ["alkaline phosphatase", "alp"], about: "Enzyme from the liver bile ducts and bones. High values can point to blocked bile flow or bone growth and repair." },
  { id: "ggt", name: "GGT", group: "Liver", unit: "U/L", ref: { high: 60 }, aliases: ["gamma glutamyl transferase", "ggtp", "gamma gt"], about: "Liver enzyme sensitive to bile-duct problems and alcohol. Helps tell whether a high ALP comes from the liver." },
  { id: "bilirubin_total", name: "Total bilirubin", group: "Liver", unit: "mg/dL", ref: { low: 0.3, high: 1.2 }, aliases: ["bilirubin total", "serum bilirubin"], about: "Yellow pigment from the normal breakdown of old red blood cells, cleared by the liver. Mildly high levels with normal liver enzymes are often Gilbert's syndrome, a common harmless trait." },
  { id: "albumin", name: "Albumin", group: "Liver", unit: "g/dL", ref: { low: 3.5, high: 5.2 }, aliases: ["serum albumin"], about: "Main protein in blood, made by the liver. Keeps fluid in the blood vessels and carries hormones and drugs. Low levels can mean poor nutrition or liver or kidney disease." },
  { id: "total_protein", name: "Total protein", group: "Liver", unit: "g/dL", ref: { low: 6.4, high: 8.3 }, aliases: ["protein total", "serum protein"], about: "All protein in the blood: albumin plus globulins (mostly antibodies). A broad check of nutrition, liver and immune health." },

  // Kidneys
  { id: "creatinine", name: "Creatinine", group: "Kidneys", unit: "mg/dL", ref: { low: 0.7, high: 1.3 }, aliases: ["serum creatinine"], about: "Waste product from muscle, filtered out by the kidneys. Rising creatinine can mean the kidneys are filtering less. Muscular people and creatine users run higher." },
  { id: "bun", name: "Blood urea nitrogen", group: "Kidneys", unit: "mg/dL", ref: { low: 7, high: 20 }, aliases: ["bun", "urea nitrogen"], about: "Blood urea nitrogen: nitrogen from protein breakdown, cleared by the kidneys. Rises with dehydration, high protein intake or reduced kidney function." },
  { id: "urea", name: "Urea", group: "Kidneys", unit: "mg/dL", ref: { low: 17, high: 43 }, aliases: ["blood urea", "serum urea"], about: "Waste from breaking down protein, cleared by the kidneys. Same information as BUN in different units." },
  { id: "egfr", name: "eGFR", group: "Kidneys", unit: "mL/min/1.73m²", ref: { low: 90 }, aliases: ["estimated glomerular filtration rate"], about: "Estimated glomerular filtration rate: how much blood the kidneys filter per minute, calculated from creatinine, age and sex. 90+ is normal." },
  { id: "sodium", name: "Sodium", group: "Kidneys", unit: "mmol/L", ref: { low: 136, high: 145 }, aliases: ["na", "serum sodium"], about: "Main salt in the blood. Controls fluid balance; abnormal levels usually reflect hydration or hormone problems rather than diet." },
  { id: "potassium", name: "Potassium", group: "Kidneys", unit: "mmol/L", ref: { low: 3.5, high: 5.1 }, aliases: ["k", "serum potassium"], about: "Mineral that keeps the heart and muscles firing normally. Both high and low levels can affect heart rhythm." },

  // Blood (CBC)
  { id: "hemoglobin", name: "Hemoglobin", group: "Blood", unit: "g/dL", ref: { low: 13, high: 17 }, aliases: ["haemoglobin", "hb", "hgb"], about: "Protein in red blood cells that carries oxygen. Low means anaemia (tiredness, breathlessness); endurance athletes and people at altitude often run higher." },
  { id: "rbc", name: "Red blood cells", group: "Blood", unit: "×10⁶/µL", ref: { low: 4.5, high: 5.5 }, aliases: ["rbc count", "total rbc"], about: "Number of red blood cells, which carry oxygen from the lungs to the body." },
  { id: "wbc", name: "White blood cells", group: "Blood", unit: "×10³/µL", ref: { low: 4, high: 10 }, aliases: ["total leucocyte count", "tlc", "wbc count", "total wbc"], about: "Number of white blood cells, the immune system's cells. High can mean infection or inflammation; low can follow viral illness." },
  { id: "platelets", name: "Platelets", group: "Blood", unit: "×10³/µL", ref: { low: 150, high: 410 }, aliases: ["platelet count", "plt"], about: "Cell fragments that help blood clot. Low counts raise bleeding risk; high counts can follow inflammation." },
  { id: "hematocrit", name: "Hematocrit", group: "Blood", unit: "%", ref: { low: 40, high: 50 }, aliases: ["pcv", "packed cell volume", "haematocrit", "hct"], about: "Share of blood volume made up of red blood cells. Rises with dehydration." },
  { id: "mcv", name: "MCV", group: "Blood", unit: "fL", ref: { low: 83, high: 101 }, aliases: ["mean corpuscular volume"], about: "Average size of red blood cells. Small cells suggest iron deficiency; large cells suggest low B12 or folate." },
  { id: "neutrophils", name: "Neutrophils", group: "Blood", unit: "%", ref: { low: 40, high: 80 }, about: "Most common white blood cell, the first responders to bacterial infection. Shown as a share of all white cells." },
  { id: "lymphocytes", name: "Lymphocytes", group: "Blood", unit: "%", ref: { low: 20, high: 40 }, about: "White blood cells that fight viruses and make antibodies. A slightly high share is common after a recent viral illness." },

  // Iron
  { id: "ferritin", name: "Ferritin", group: "Iron", unit: "ng/mL", ref: { low: 30, high: 400 }, aliases: ["serum ferritin"], about: "Protein that stores iron. The best single measure of the body's iron reserves; low means depleted stores even before anaemia. Also rises with inflammation." },
  { id: "iron", name: "Iron", group: "Iron", unit: "µg/dL", ref: { low: 65, high: 175 }, aliases: ["serum iron"], about: "Iron circulating in the blood right now, bound to transferrin. Swings a lot with time of day and recent meals, so it's read together with transferrin saturation and ferritin." },
  { id: "tibc", name: "TIBC", group: "Iron", unit: "µg/dL", ref: { low: 250, high: 450 }, aliases: ["total iron binding capacity"], about: "Total iron-binding capacity: how much iron the blood could carry. Goes up when iron stores are low and down when they are high." },
  { id: "tsat", name: "Transferrin saturation", group: "Iron", unit: "%", ref: { low: 20, high: 50 }, aliases: ["% transferrin saturation"], about: "Transferrin saturation: how full the blood's iron carrier is. Low suggests iron deficiency; persistently high can suggest iron overload and is usually rechecked fasting with ferritin." },

  // Thyroid
  { id: "tsh", name: "TSH", group: "Thyroid", unit: "µIU/mL", ref: { low: 0.27, high: 4.2 }, aliases: ["tsh ultrasensitive", "thyroid stimulating hormone", "tsh 3rd generation"], about: "Thyroid-stimulating hormone, from the pituitary gland, tells the thyroid to make hormones. High TSH means the thyroid needs extra pushing (underactive); low means it's overactive. It varies with time of day, sleep and stress, so a mild rise is usually rechecked." },
  { id: "t3_total", name: "T3 (total)", group: "Thyroid", unit: "ng/dL", ref: { low: 80, high: 200 }, aliases: ["total t3", "triiodothyronine"], about: "Triiodothyronine, the active thyroid hormone that sets how fast the body burns energy." },
  { id: "t4_total", name: "T4 (total)", group: "Thyroid", unit: "µg/dL", ref: { low: 5.1, high: 14.1 }, aliases: ["total t4", "thyroxine"], about: "Thyroxine, the main hormone the thyroid releases. The body converts it into active T3." },

  // Vitamins
  { id: "vitamin_d", name: "Vitamin D (25-OH)", group: "Vitamins", unit: "ng/mL", ref: { low: 30, high: 100 }, aliases: ["25-oh vitamin d", "25 hydroxy vitamin d", "vitamin d total"], about: "Vitamin D made in the skin from sunlight. Needed for bones, muscles and immunity. Under 20 is deficient, 30\u2013100 sufficient. Very common to be low in India despite the sun." },
  { id: "vitamin_b12", name: "Vitamin B12", group: "Vitamins", unit: "pg/mL", ref: { low: 211, high: 911 }, aliases: ["cyanocobalamin", "b12"], about: "Vitamin needed for nerves and red blood cells. Found mainly in animal foods, so vegetarians often run low; low-normal values can still cause symptoms." },
  { id: "folate", name: "Folate", group: "Vitamins", unit: "ng/mL", ref: { low: 4.6 }, aliases: ["folic acid", "serum folate"], about: "B vitamin (B9) needed to make new cells. Found in leafy greens and pulses. Low levels can cause anaemia." },

  // Inflammation
  { id: "crp", name: "CRP", group: "Inflammation", unit: "mg/L", ref: { high: 10 }, aliases: ["c reactive protein", "c-reactive protein"], about: "C-reactive protein, made by the liver when there's inflammation or infection somewhere in the body. This standard test only detects clear inflammation; a result below 5 means none was found." },
  { id: "hs_crp", name: "hs-CRP", group: "Inflammation", unit: "mg/L", ref: { high: 1 }, aliases: ["high sensitivity c-reactive protein", "hscrp", "crp high sensitivity"], about: "High-sensitivity CRP: detects low-grade inflammation linked to heart risk. Under 1 mg/L is low risk, over 3 high. Rises for a few days after illness or very hard training." },
  { id: "esr", name: "ESR", group: "Inflammation", unit: "mm/hr", ref: { high: 15 }, aliases: ["erythrocyte sedimentation rate"], about: "Erythrocyte sedimentation rate: how fast red cells settle in a tube. A general, non-specific sign of inflammation." },
  { id: "homocysteine", name: "Homocysteine", group: "Inflammation", unit: "µmol/L", ref: { high: 15 }, about: "Amino acid that builds up when B12, folate or B6 are low. High levels are linked to heart and blood-vessel disease." },

  // Hormones
  { id: "testosterone_total", name: "Testosterone (total)", group: "Hormones", unit: "ng/dL", ref: { low: 264, high: 916 }, aliases: ["testosterone", "serum testosterone"], about: "Main male sex hormone. Affects muscle, energy, mood and libido. Highest in the morning, and lowered by poor sleep, low body fat or overtraining." },
  { id: "cortisol_am", name: "Cortisol (morning)", group: "Hormones", unit: "µg/dL", ref: { low: 6.2, high: 19.4 }, aliases: ["cortisol"], about: "Stress hormone, highest in the morning. Very high or low levels can point to adrenal problems." },
];

const BY_ID = new Map(MARKERS.map((marker) => [marker.id, marker]));

export function getMarker(id: string): MarkerDef | undefined {
  return BY_ID.get(id);
}

const normalise = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9()%]+/g, " ").trim();

const BY_ALIAS = new Map<string, string>();
for (const marker of MARKERS) {
  for (const label of [marker.id, marker.name, ...(marker.aliases ?? [])]) {
    BY_ALIAS.set(normalise(label), marker.id);
  }
}

/** Match a name as printed on a lab report to a catalogue id. */
export function findMarkerId(printedName: string): string | undefined {
  return BY_ALIAS.get(normalise(printedName));
}
