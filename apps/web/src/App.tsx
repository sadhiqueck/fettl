import { isDemo } from "./features/demo/mode";
import { RouterProvider } from "react-router-dom";
import { Toaster } from "@/shared/components/ui/sonner";
import { ThemeProvider } from "./context/ThemeProvider";
import { router } from "./routes/router";
import { TooltipProvider } from "@/shared/components/ui/tooltip";

function App() {
  return (
    <ThemeProvider>
      <TooltipProvider delayDuration={300}>
        <Toaster position={isDemo ? "bottom-center" : "top-center"} />
        <RouterProvider router={router} />
      </TooltipProvider>
    </ThemeProvider>
  );
}

export default App;
