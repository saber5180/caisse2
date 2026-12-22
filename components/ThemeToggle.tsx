"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/shadcn/button";
import { cn } from "@/lib/utils";

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={isDark ? "Passer en mode clair" : "Passer en mode sombre"}
      title={isDark ? "Mode clair" : "Mode sombre"}
      className={cn("h-8 gap-1.5 px-2.5 text-xs font-medium", className)}
    >
      {isDark ? (
        <>
          <Sun className="size-3.5 text-amber-400" />
          <span className="hidden sm:inline">Clair</span>
        </>
      ) : (
        <>
          <Moon className="size-3.5 text-slate-600" />
          <span className="hidden sm:inline">Sombre</span>
        </>
      )}
    </Button>
  );
}
