export interface GenerateResponse {
  traceId: string;
  sourceGraph: {
    program: string;
    files: string[];
    subroutines: string[];
  };
  retrievalHits: Array<{ id: string; title: string; evidence: string }>;
  plan: string;
  ir: Record<string, unknown>;
  generatedCode: string;
  verification: {
    oldOutputHash: string;
    newOutputHash: string;
    diff: unknown[];
  };
}
