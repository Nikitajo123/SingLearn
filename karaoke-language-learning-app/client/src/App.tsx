import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";
import OnboardingGate from '@/components/OnboardingGate';

const SingMode = lazy(() => import("./pages/SingMode.tsx"));
const GapMode = lazy(() => import("./pages/GapMode.tsx"));
const Profile = lazy(() => import("@/pages/Profile"));
const Classroom = lazy(() => import("@/pages/Classroom"));
const Vocabulary = lazy(() => import("@/pages/Vocabulary"));

const queryClient = new QueryClient();

const App = () => (
  <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <OnboardingGate />
        <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/sing/:songId" element={<SingMode />} />
          <Route path="/gaps/:songId" element={<GapMode />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/class" element={<Classroom />} />
          <Route path="/vocab" element={<Vocabulary />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
  </ThemeProvider>
);

export default App;