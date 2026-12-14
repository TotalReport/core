import { Button } from "@/components/ui/button.jsx";
import { Link } from "@modern-js/runtime/router";
import { ExternalLink } from "lucide-react";

export type TestsFilterLinkButtonProps = {
  href: string;
  label?: string;
};

export const TestsFilterLinkButton = ({
  href,
  label = "Open filtered tests",
}: TestsFilterLinkButtonProps) => {
  return (
    <Button
      asChild
      variant="ghost"
      size="icon-xs"
      className="text-muted-foreground hover:text-foreground"
    >
      <Link
        to={href}
        title={href}
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
      >
        <ExternalLink />
      </Link>
    </Button>
  );
};
