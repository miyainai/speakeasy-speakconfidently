type WritingReference = { id: string; transcript?: string | null };

/** Preserve creator selection order; summaries cannot stand in for spoken language. */
export function referenceWritingEvidence<T extends WritingReference>(references: T[]) {
  const spokenReferences = references.filter((reference) => reference.transcript?.trim());
  return {
    languageAnchor: spokenReferences[0] ?? null,
    spokenReferences,
    analysisOnlyReferences: references.filter((reference) => !reference.transcript?.trim()),
  };
}