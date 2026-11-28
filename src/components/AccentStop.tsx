/**
 * Renders heading copy with the brand's coloured full stop.
 *
 * CMS copy may or may not end in a full stop. Appending the accent dot blindly
 * produced "building.." on pages whose copy already ended in one, so trailing
 * dots are stripped first, and copy ending in "?" or "!" gets no dot at all.
 */
export function AccentStop({
  text,
  className = "text-accent",
}: {
  text: string;
  className?: string;
}) {
  const trimmed = text.trimEnd();
  if (/[?!…]$/u.test(trimmed)) return <>{trimmed}</>;
  const body = trimmed.replace(/\.+$/u, "");
  return (
    <>
      {body}
      <span className={className} aria-hidden="true">
        .
      </span>
    </>
  );
}
