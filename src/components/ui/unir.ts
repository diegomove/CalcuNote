/** Une clases de CSS e ignora las vacías: `unir("a", cond && "b")`. */
export function unir(...clases: (string | false | null | undefined)[]) {
  return clases.filter(Boolean).join(" ");
}
