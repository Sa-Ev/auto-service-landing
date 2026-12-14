/** "Rechnung erstellen" is allowed only for exactly the card that was drafted. */
export function canIssue(draftPayload: string | null, currentPayload: string, itemCount: number): boolean {
  return itemCount > 0 && draftPayload === currentPayload
}
