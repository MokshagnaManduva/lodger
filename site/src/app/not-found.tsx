import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/Button";

/**
 * The 404 page.
 *
 * Next writes this to `out/404.html`, which GitHub Pages serves automatically for any
 * unknown path — so it works on a static host with no configuration.
 */
export default function NotFound() {
  return (
    <Container width="reading" className="py-20">
      <h1 className="text-title uppercase text-ink">Nobody lives here</h1>
      <p className="mt-4 text-ink-muted">
        That page does not exist. It may have been moved, or the link that brought you
        here may be out of date.
      </p>

      <div className="mt-8 flex flex-wrap gap-3">
        <Button href="/" variant="primary">
          Go to the home page
        </Button>
        <Button href="/packs" variant="secondary">
          Meet the characters
        </Button>
      </div>
    </Container>
  );
}
