export type Gender = 'F' | 'M';
export type Cough = 'None' | 'Dry' | 'Wet' | 'Bloody';
export type Fever = 'None' | 'Low' | 'Moderate' | 'High';
export type Severity4 = 'None' | 'Mild' | 'Moderate' | 'Severe';
export type YesNo = 'No' | 'Yes';
export type SputumColor = 'Clear' | 'Yellow' | 'Green' | 'Bloody';

export interface CaseInput {
  Gender: Gender;
  Age: number;
  Cough: Cough;
  Fever: Fever;
  Shortness_of_breath: Severity4;
  Chest_pain: Severity4;
  Fatigue: Severity4;
  Confusion: YesNo;
  Oxygen_saturation: number;
  Crackles: YesNo;
  Sputum_color: SputumColor;
  Temperature: number;
}

export interface ReviseUpdate extends CaseInput {
  Diagnosis: YesNo;
}

export interface SplitEval {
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
  split_eval: SplitEval | null;
  features: string[];
  feature_importances: Record<string, number>;
}

export interface LocalDetail {
  feature: string;
  query_raw: string | number;
  query_enc: number;
  case_raw: string | number;
  case_enc: number;
  type: 'Nominal' | 'Numeric' | 'Ordinal';
  range: number | string;
  local_sim: number;
  weight: number;
  weighted_sim: number;
}

export interface RetrievedCase {
  rank: number;
  PatientID: string;
  global_similarity_pct: number;
  rf_proximity_pct: number;
  matching_trees_count: number;
  total_trees: number;
  Diagnosis: YesNo;
  Diagnosis_label: string;
  weight_sum: number;
  weighted_sum: number;
  local_details: LocalDetail[];
}

export interface TreePathStep {
  feature: string;
  value: string | number;
  operator: string;
  threshold_display: string | number;
  gini: number;
  samples: number;
  class_counts: {
    No: number;
    Yes: number;
  };
}

export interface TreeDetail {
  tree_no: number;
  leaf_id: number;
  prediction: YesNo;
  path: TreePathStep[];
}

export interface CbrResult {
  diagnosis: YesNo;
  diagnosis_label: string;
  confidence_pct: number;
  retrieve: {
    top_k: RetrievedCase[];
  };
  reuse: {
    votes_yes: number;
    votes_no: number;
    total_trees: number;
    tree_details: TreeDetail[];
  };
}

export interface ReviseItem extends CaseInput {
  id: string;
  Diagnosis: YesNo;
  confidence_pct: number;
  status: 'Pending' | 'Retained' | string;
  created_at?: string;
  retained_patient_id?: string;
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

