/** A face from the sheet made by scripts/portraits.mjs: four across, the disciples in order and then Jesus. */
export function Portrait({ index }: { index: number }) {
  return <span className="portrait" aria-hidden="true" style={{ backgroundImage: `url(${import.meta.env.BASE_URL}people/faces.webp)`, backgroundPosition: `${((index % 4) / 3) * 100}% ${(Math.floor(index / 4) / 2) * 100}%` }} />;
}
