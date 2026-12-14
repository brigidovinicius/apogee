export function stepCard(row: HTMLDivElement, direction: number) {
  const limit = row.scrollWidth - row.clientWidth;
  const positions = Array.from(row.children, card => Math.min(limit, (card as HTMLElement).offsetLeft));
  const target = direction > 0
    ? positions.find(left => left > row.scrollLeft + 2) ?? limit
    : positions.reverse().find(left => left < row.scrollLeft - 2) ?? 0;
  row.scrollTo({ left: target });
}
