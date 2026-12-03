export interface AuthUser {
  username: string;
  name: string;
  role: string;
}

export type Gender = 'F' | 'M';
export type CoughType = 'None' | 'Dry' | 'Wet' | 'Bloody';
export type FeverLevel = 'None' | 'Low' | 'Moderate' | 'High';
export type SeverityLevel = 'None' | 'Mild' | 'Moderate' | 'Severe';
export type YesNo = 'No' | 'Yes';
export type SputumColor = 'Clear' | 'Yellow' | 'Green' | 'Bloody';

export interface CaseInput {
  Gender: Gender;
  Age: number;
  Cough: CoughType;
  Fever: FeverLevel;
  Shortness_of_breath: SeverityLevel;
  Chest_pain: SeverityLevel;
  Fatigue: SeverityLevel;
  Confusion: YesNo;
  Oxygen_saturation: number;
  Crackles: YesNo;
  Sputum_color: SputumColor;
  Temperature: number;
}

export interface SplitEval {
  ratio: string;
  train_count: number;
  test_count: number;
  train_accuracy: number;
  test_accuracy: number;
  precision: number;
  recall: number;
  f1_score: number;
}

export interface MetaResponse {
  total_cases: number;
  n_trees: number;
  train_accuracy: number;
  oob_accuracy: number;
  split_eval: SplitEval;
  features: string[];
  feature_importances: Record<string, number>;
}

export interface LocalDetail {
  feature: string;
  type: 'Nominal' | 'Numerik' | 'Ordinal';
  query_raw: string | number;
  case_raw: string | number;
  query_enc: number;
  case_enc: number;
  range: number;
  local_sim: number;
  weight: number;
  weighted_sim: number;
}

export interface RetrievedCase {
  rank: number;
  PatientID: string;
  Diagnosis: YesNo;
  Diagnosis_label: string;
  matching_trees_count: number;
  total_trees: number;
  matching_trees: number[];
  rf_proximity_pct: number;
  global_similarity_pct: number;
  similarity_pct: number;
  weight_sum: number;
  weighted_sum: number;
  local_details: LocalDetail[];
  attributes: CaseInput;
}

export interface TreePathStep {
  feature: string;
  feature_label: string;
  value: number;
  operator: '<=' | '>';
  threshold: number;
  threshold_display: string;
  gini: number;
  samples: number;
  class_counts: { No: number; Yes: number };
}

export interface TreeDetail {
  tree_no: number;
  leaf_id: number;
  prediction: YesNo;
  prediction_label: string;
  path: TreePathStep[];
}

export interface CbrResult {
  diagnosis: YesNo;
  diagnosis_label: string;
  confidence_pct: number;
  encoded_input: Record<string, number>;
  retrieve: {
    method: string;
    formula: string;
    total_cases_searched: number;
    total_trees: number;
    top_k: RetrievedCase[];
    feature_importances: Record<string, number>;
  };
  reuse: {
    method: string;
    formula: string;
    votes_yes: number;
    votes_no: number;
    total_trees: number;
    tree_details: TreeDetail[];
  };
}

export interface ReviseItem extends CaseInput {
  id: string;
  created_at: string;
  status: 'Revise' | 'Retained';
  retained_patient_id: string | null;
  confidence_pct: number;
  Diagnosis: YesNo;
}

export interface DiagnoseResponse {
  cbr: CbrResult;
  revise_entry: ReviseItem;
  message: string;
}

export interface RetainResponse {
  revise_item: ReviseItem;
  retained_case: CaseRecord;
  total_cases: number;
  oob_accuracy: number;
  train_accuracy: number;
  cbr_status: string;
  message: string;
}

export interface CaseRecord extends CaseInput {
  PatientID: string;
  Diagnosis: YesNo;
}

export interface CasesResponse {
  total: number;
  items: CaseRecord[];
}

