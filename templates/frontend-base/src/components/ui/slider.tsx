"use client";

import * as React from "react";
import * as SliderPrimitive from "@radix-ui/react-slider";
import { cn } from "@/lib/utils";

/**
 * shadcn/ui Slider on Radix. Pass two values for a range (min and max handles).
 * Keyboard: arrows step, Page Up/Down jump, Home/End go to the ends.
 * `thumbLabels` names each handle for screen readers, e.g. ["Minimum price", "Maximum price"].
 */
export function Slider({
  className,
  thumbLabels = [],
  ...props
}: React.ComponentProps<typeof SliderPrimitive.Root> & { thumbLabels?: string[] }) {
  const count = (props.value ?? props.defaultValue ?? [0]).length;
  return (
    <SliderPrimitive.Root
      className={cn("relative flex w-full touch-none select-none items-center py-2 data-[disabled]:opacity-50", className)}
      {...props}
    >
      <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-muted">
        <SliderPrimitive.Range className="absolute h-full bg-primary" />
      </SliderPrimitive.Track>
      {Array.from({ length: count }).map((_, index) => (
        <SliderPrimitive.Thumb
          key={index}
          aria-label={thumbLabels[index]}
          className="block h-5 w-5 rounded-full border-2 border-primary bg-background shadow-md transition-[box-shadow,transform] hover:scale-110 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/30 active:scale-110 motion-reduce:transform-none"
        />
      ))}
    </SliderPrimitive.Root>
  );
}
