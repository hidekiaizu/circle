/** What went wrong, right where it happened. */
export default function ErrorText({ children }: { children: string }) {
  return children && <p role="alert" className="mt-2 text-sm leading-snug font-medium text-danger">{children}</p>;
}
