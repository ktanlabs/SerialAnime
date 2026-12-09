import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

/*
 * Düğme — Unbound dilinde.
 *
 * Her dolu düğme yüzeyden 4 px yükselir: gövdenin altında dolu bir "sahne" durur,
 * basınca gövde sahneye iner (PressSprings `--press-y` yazar). Yalnızca gölge ve
 * translate değişir; düzen kaymaz. Sessiz düğmeler (ghost, link) sahne taşımaz.
 */
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-control text-sm font-semibold outline-none select-none focus-visible:ring-[3px] focus-visible:ring-halo disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "press [--ledge:var(--ledge-primary)] bg-primary text-primary-foreground hover:bg-primary/90",
        outline:
          "press [--ledge:var(--ledge-outline)] border border-border bg-card text-foreground hover:bg-accent",
        secondary:
          "press [--ledge:var(--ledge-secondary)] bg-secondary text-secondary-foreground hover:bg-accent",
        destructive:
          "press [--ledge:var(--ledge-secondary)] bg-secondary text-destructive hover:bg-accent",
        ghost: "press-flat text-foreground hover:bg-accent hover:text-accent-foreground",
        link: "press-flat text-link underline-offset-4 hover:underline",
      },
      size: {
        default: "h-(--control-body) px-5 has-[>svg]:px-4",
        xs: "h-6 gap-1 rounded-item px-2 text-xs",
        sm: "h-9 gap-1.5 px-3.5 text-[0.8125rem]",
        lg: "h-11 px-7 has-[>svg]:px-5",
        icon: "size-(--control-body)",
        "icon-xs": "size-6 rounded-item",
        "icon-sm": "size-9 rounded-md",
        "icon-lg": "size-11",
      },
    },
    // Sahnesiz düğmelerin gövdesi tüm ayak izini doldurur.
    compoundVariants: [
      { variant: ["ghost", "link"], size: "default", className: "h-(--control-h)" },
      { variant: ["ghost", "link"], size: "sm", className: "h-9" },
      { variant: ["ghost", "link"], size: "lg", className: "h-12" },
      { variant: ["ghost", "link"], size: "icon", className: "size-(--control-h)" },
      { variant: ["ghost", "link"], size: "icon-sm", className: "size-9" },
      { variant: ["ghost", "link"], size: "icon-lg", className: "size-12" },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
