// Every email address shown on the marketing pages is a link. Copy is written as plain strings
// (the question lists), so this turns any address inside one into a mailto link.

const EMAIL = /([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;

/** Renders `text` with each email address in it as an underlined mailto link. */
export function WithMailLinks({ text }: { text: string }) {
  // split() with a capture group keeps the matches at the odd indexes
  return (
    <>
      {text.split(EMAIL).map((part, i) =>
        i % 2 === 1 ? (
          <a key={i} href={`mailto:${part}`} className="o-link o-link--on text-primary">
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </>
  );
}
