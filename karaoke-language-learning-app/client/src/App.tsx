import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Index from "./pages/Index.tsx";
import SingMode from "./pages/SingMode.tsx";
import GapMode from "./pages/GapMode.tsx";
import NotFound from "./pages/NotFound.tsx";
import Profile from '@/pages/Profile';
import Classroom from '@/pages/Classroom';
import Vocabulary from '@/pages/Vocabulary';

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/sing/:songId" element={<SingMode />} />
          <Route path="/gaps/:songId" element={<GapMode />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/class" element={<Classroom />} />
          <Route path="/vocab" element={<Vocabulary />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;