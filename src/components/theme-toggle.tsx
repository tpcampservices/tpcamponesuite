import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/theme-provider";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

export function ThemeToggle() {
  const { toggleTheme } = useTheme();
  return (
    <TooltipProvider delayDuration={250}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button variant="outline" size="icon" onClick={toggleTheme} aria-label="Toggle light and dark mode" className="shrink-0 border-border text-muted-foreground hover:bg-muted hover:text-foreground">
            <Sun className="hidden dark:block" aria-hidden="true" />
            <Moon className="block dark:hidden" aria-hidden="true" />
          </Button>
        </TooltipTrigger>
        <TooltipContent><span className="hidden dark:inline">Switch to Light Mode</span><span className="dark:hidden">Switch to Dark Mode</span></TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}